import { expect } from 'chai'

process.env.JWT_SECRET = 'a'.repeat(64)

const { requireOwner, signAccessToken, verifyAccessToken } = await import('../src/middleware/auth.js')

describe('Protected system owner', () => {
  const owner = {
    user_id: '123e4567-e89b-12d3-a456-426614174000',
    email: 'owner@example.com',
    role: 'administrator',
    is_owner: true,
  }

  it('marks only the provisioned owner claim in signed access tokens', () => {
    expect(verifyAccessToken(signAccessToken(owner))).to.have.property('is_owner', true)
    expect(verifyAccessToken(signAccessToken({ ...owner, is_owner: false })).is_owner).to.equal(undefined)
  })

  it('allows the owner-only API only for the owner claim', () => {
    const next = (error) => error
    expect(requireOwner({ user: owner }, {}, next)).to.equal(undefined)
    expect(requireOwner({ user: { ...owner, is_owner: false } }, {}, next).status).to.equal(403)
    expect(requireOwner({}, {}, next).status).to.equal(401)
  })
})
