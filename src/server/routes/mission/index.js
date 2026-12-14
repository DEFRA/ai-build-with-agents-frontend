import { missionController } from './controller.js'

export const mission = {
  plugin: {
    name: 'mission',
    register(server) {
      server.route([{ method: 'GET', path: '/mission', ...missionController }])
    }
  }
}
