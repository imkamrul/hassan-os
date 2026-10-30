import { describe, it, expect } from 'vitest'

// Helper replicating the validation and sanitization logic of submit-website-enquiry
interface WebsiteEnquiryInput {
  name: string
  phone: string
  email?: string | null
  location: string
  service?: string
  area?: number | string | null
  budget?: string | null
  startDate?: string | null
  message?: string | null
  website_hp_check?: string | null
}

const SERVICE_MAPPINGS: Record<string, string> = {
  'Residential Construction': 'Turnkey Construction',
  'Architectural Planning & Drawings': 'House Planning & Design',
  'Structural Design & Engineering': 'Structural Design',
  'Construction Estimation & BOQ': 'BOQ & Estimation',
  'Project Supervision': 'Site Supervision',
  'Commercial Construction': 'Turnkey Construction',
  'Interior Design & Execution': 'Interior Design',
  'Religious & Community Projects': 'RCC Construction',
  'Renovation & Modernization': 'Renovation',
}

function processEnquiryPayload(body: WebsiteEnquiryInput) {
  // 1. Honeypot check
  if (body.website_hp_check && body.website_hp_check.trim().length > 0) {
    return {
      status: 200,
      isSpamBot: true,
      success: true,
      reference: 'HC-ENQ-MOCK-SPAM',
    }
  }

  // 2. Sanitization
  const name = String(body.name || '').trim().slice(0, 100)
  const phone = String(body.phone || '').replace(/[^0-9+]/g, '').slice(0, 20)
  const email = body.email ? String(body.email).trim().toLowerCase().slice(0, 120) : null
  const location = String(body.location || '').trim().slice(0, 200)
  const rawService = String(body.service || 'Turnkey Construction').trim().slice(0, 100)

  // 3. Validation
  if (!name || name.length < 2) {
    return { status: 422, error: 'Full Name is required (minimum 2 characters).' }
  }

  const digitCount = phone.replace(/\D/g, '').length
  if (!phone || digitCount < 10) {
    return { status: 422, error: 'A valid contact phone number with at least 10 digits is required.' }
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { status: 422, error: 'Please provide a valid email address.' }
  }

  const mappedService = SERVICE_MAPPINGS[rawService] || 'Turnkey Construction'

  return {
    status: 201,
    success: true,
    data: {
      name,
      phone,
      email,
      address: location || 'Assam',
      lead_source: 'Website',
      status: 'New Enquiry',
      service_required: mappedService,
      services_required: [mappedService],
      service_other: rawService !== mappedService ? rawService : null,
    },
  }
}

describe('Submit Website Enquiry — Validation & Security Logic', () => {
  it('validates required name and phone correctly', () => {
    const missingName = processEnquiryPayload({
      name: ' ',
      phone: '9864012345',
      location: 'Guwahati',
    })
    expect(missingName.status).toBe(422)
    expect(missingName.error).toBe('Full Name is required (minimum 2 characters).')

    const shortPhone = processEnquiryPayload({
      name: 'Rahul Barman',
      phone: '12345',
      location: 'Morigaon',
    })
    expect(shortPhone.status).toBe(422)
    expect(shortPhone.error).toContain('at least 10 digits')
  })

  it('validates email format if provided', () => {
    const invalidEmail = processEnquiryPayload({
      name: 'Rahul Barman',
      phone: '9864012345',
      email: 'not-an-email',
      location: 'Morigaon',
    })
    expect(invalidEmail.status).toBe(422)
    expect(invalidEmail.error).toBe('Please provide a valid email address.')

    const validEmail = processEnquiryPayload({
      name: 'Rahul Barman',
      phone: '9864012345',
      email: 'rahul.barman@gmail.com',
      location: 'Morigaon',
    })
    expect(validEmail.status).toBe(201)
  })

  it('intercepts bot spam using honeypot silently without inserting', () => {
    const botSubmission = processEnquiryPayload({
      name: 'Spam Bot',
      phone: '9864012345',
      location: 'Internet',
      website_hp_check: 'http://spam-link.ru',
    })
    expect(botSubmission.status).toBe(200)
    expect(botSubmission.isSpamBot).toBe(true)
    expect(botSubmission.success).toBe(true)
  })

  it('sanitizes and truncates overly long user inputs', () => {
    const hugeName = 'A'.repeat(500)
    const res = processEnquiryPayload({
      name: hugeName,
      phone: '+91 98640 12345',
      location: 'Guwahati',
    })
    expect(res.status).toBe(201)
    if (res.data) {
      expect(res.data.name.length).toBe(100)
      expect(res.data.phone).toBe('+919864012345')
      expect(res.data.lead_source).toBe('Website')
      expect(res.data.status).toBe('New Enquiry')
    }
  })

  it('correctly maps website service dropdown to standardized CRM services', () => {
    const architectural = processEnquiryPayload({
      name: 'Kamal Bora',
      phone: '9864012345',
      location: 'Jorhat',
      service: 'Architectural Planning & Drawings',
    })
    expect(architectural.status).toBe(201)
    if (architectural.data) {
      expect(architectural.data.service_required).toBe('House Planning & Design')
      expect(architectural.data.services_required).toContain('House Planning & Design')
    }

    const structural = processEnquiryPayload({
      name: 'Deepak Nath',
      phone: '9864012345',
      location: 'Nagaon',
      service: 'Structural Design & Engineering',
    })
    expect(structural.status).toBe(201)
    if (structural.data) {
      expect(structural.data.service_required).toBe('Structural Design')
    }
  })
})
