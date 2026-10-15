import express from 'express'
import { supabase } from '../supabaseClient.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { ApiError, asNumber, asText, asyncRoute, sendData } from '../lib/api.js'

const router = express.Router()
router.use(requireAuth, requireRole('administrator'))

router.get('/', asyncRoute(async (req, res) => {
  const limit = asNumber(req.query?.limit, 'limit', { optional: true, min: 1, max: 200, integer: true }) || 100
  const action = asText(req.query?.action, 'action', { max: 120, optional: true })
  const resourceType = asText(req.query?.resource_type, 'resource_type', { max: 120, optional: true })
  const resourceId = asText(req.query?.resource_id, 'resource_id', { max: 160, optional: true })

  let query = supabase
    .from('security_audit_log')
    .select('audit_id,actor_user_id,action,resource_type,resource_id,http_method,request_path,status_code,correlation_id,metadata,created_at,user_account(email,role)')
    .neq('action', 'POST /auth/logout')
    .order('created_at', { ascending: false })
    .limit(limit)

  if (req.user.is_owner !== true) {
    query = query.neq('action', 'SYSTEM_OWNER_PROVISIONED')
    const { data: owner, error: ownerError } = await supabase.from('user_account').select('user_id').eq('is_owner', true).maybeSingle()
    if (ownerError) throw new ApiError(500, 'Unable to load audit logs')
    if (owner) {
      query = query
        .or(`actor_user_id.is.null,actor_user_id.neq.${owner.user_id}`)
        .or(`resource_id.is.null,resource_id.neq.${owner.user_id}`)
        .or(`request_path.is.null,request_path.not.ilike.*${owner.user_id}*`)
    }
  }
  if (action) query = query.ilike('action', `%${action}%`)
  if (resourceType) query = query.eq('resource_type', resourceType)
  if (resourceId) query = query.eq('resource_id', resourceId)

  const { data, error } = await query
  if (error) throw new ApiError(500, 'Unable to load audit logs')
  return sendData(res, data || [])
}))

export default router
