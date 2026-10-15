import { emitKeypressEvents } from 'node:readline'
import { supabase } from '../src/supabaseClient.js'
import { hashPassword } from '../src/lib/security.js'

function readHiddenPassword(prompt) {
  const input = process.stdin
  if (!input.isTTY || typeof input.setRawMode !== 'function') {
    throw new Error('Run this setup command in an interactive terminal so the password can be entered without echo.')
  }

  emitKeypressEvents(input)
  input.setRawMode(true)
  input.resume()
  process.stdout.write(prompt)

  return new Promise((resolve, reject) => {
    let password = ''
    const finish = (error) => {
      input.off('keypress', onKeypress)
      input.setRawMode(false)
      input.pause()
      process.stdout.write('\n')
      if (error) reject(error)
      else resolve(password)
    }
    const onKeypress = (character, key = {}) => {
      if (key.ctrl && key.name === 'c') return finish(new Error('Owner setup cancelled.'))
      if (key.name === 'return' || key.name === 'enter') return finish()
      if (key.name === 'backspace') {
        password = password.slice(0, -1)
        return
      }
      if (character && !key.ctrl && !key.meta) password += character
    }
    input.on('keypress', onKeypress)
  })
}

async function main() {
  const [emailInput, ...nameParts] = process.argv.slice(2)
  const email = emailInput?.trim().toLowerCase()
  const fullName = nameParts.join(' ').trim()
  if (!email || email.length > 320 || !/^\S+@\S+\.\S+$/.test(email) || !fullName || fullName.length > 160) {
    throw new Error('Usage: npm run create-owner -- <email> <full name>')
  }

  const password = await readHiddenPassword('Temporary owner password (16+ characters): ')
  const confirmation = await readHiddenPassword('Confirm temporary password: ')
  if (password.length < 16 || password.length > 128) throw new Error('Use a temporary password between 16 and 128 characters.')
  if (password !== confirmation) throw new Error('Passwords do not match.')

  const password_hash = await hashPassword(password)
  const { data, error } = await supabase.rpc('create_initial_owner_account', {
    p_email: email,
    p_password_hash: password_hash,
    p_full_name: fullName,
  })
  if (error) throw new Error(`Could not provision the owner account: ${error.message}`)
  const owner = Array.isArray(data) ? data[0] : data
  if (!owner?.user_id) throw new Error('Owner provisioning completed without returning an account ID.')
  process.stdout.write(`Owner account provisioned for ${email}. Sign in normally, change the temporary password, and enroll MFA.\n`)
}

main().catch((error) => {
  process.stderr.write(`${error.message}\n`)
  process.exitCode = 1
})
