import { Notify } from 'quasar'
import { hasAccessToken, getAccessToken, authStateChange, UnauthorizedError } from './auth'
import { set } from 'lodash'
import { i18n } from '@/boot/i18n'
const originalFetch = window.fetch.bind(window)

async function _fetch(...args) {
  let [resource, options] = args
  if (!options) {
    options = {}
  }

  // request interceptor here
  if (hasAccessToken()) {
    set(options, 'headers.authorization', `Bearer ${getAccessToken()}`) // headers are all lowercased by originalfetch
  }

  const response = await originalFetch(resource, options)

  // response interceptor here
  if (response.status == 401) {
    // could add redirect here?
    authStateChange(null) // change state to logout, so ui can require login again.
    throw new UnauthorizedError(i18n.global.t('You are not authorized, or your session has expired.'))
  }

  return response
}

async function remoteProcedureCall(url, method = 'GET') {
  let headers = { 'Content-Type': 'application/json' }

  try {
    const response = await _fetch(url, {
      method: method,
      headers: headers,
    })
    console.log(response)
    if (!response.ok) {
      throw i18n.global.t('Error: {status}', { status: `${response.status} ${response.statusText}` })
    }
  } catch (error) {
    console.error(error)
    Notify.create({
      message: error,
      caption: i18n.global.t('Request error'),
      color: 'negative',
    })
  }
}

export { remoteProcedureCall, _fetch }
