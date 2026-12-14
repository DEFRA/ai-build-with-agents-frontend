import Blankie from 'blankie'

import { config } from '#/config/config.js'

const ANALYTICS_CONNECT = [
  'https://www.google.com',
  'https://*.google-analytics.com',
  'https://*.analytics.google.com',
  'https://*.googletagmanager.com'
]
const ANALYTICS_SCRIPTS = [
  'https://*.googletagmanager.com',
  'https://*.google-analytics.com'
]

/**
 * The content security policy. Google's hosts are allowed only when
 * analytics is set up, so a service without analytics allows its own
 * origin alone.
 */
export function contentSecurityPolicyOptions(
  hasAnalytics = Boolean(config.get('googleAnalytics.googleTagManagerKey'))
) {
  return {
    defaultSrc: ['self'],
    connectSrc: [
      'self',
      'wss',
      'data:',
      ...(hasAnalytics ? ANALYTICS_CONNECT : [])
    ],
    imgSrc: ['self', 'data:'],
    mediaSrc: ['self'],
    frameSrc: hasAnalytics ? ['https://www.googletagmanager.com'] : ['none'],
    fontSrc: ['self', 'data:'],
    objectSrc: ['none'],
    scriptSrc: [
      'self',
      "'sha256-GUQ5ad8JK5KmEWmROf3LZd9ge94daqNvd8xy9YS1iDw='",
      ...(hasAnalytics ? ANALYTICS_SCRIPTS : [])
    ],
    styleSrc: ['self'],
    frameAncestors: ['none'],
    formAction: ['self'],
    manifestSrc: ['self'],
    generateNonces: true
  }
}

/**
 * Manage content security policies.
 * @satisfies {import('@hapi/hapi').Plugin}
 */
const contentSecurityPolicy = {
  plugin: Blankie,
  options: contentSecurityPolicyOptions()
}

export { contentSecurityPolicy }
