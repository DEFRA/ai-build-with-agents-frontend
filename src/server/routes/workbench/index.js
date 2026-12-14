import { workbenchController } from './controller.js'

export const workbench = {
  plugin: {
    name: 'workbench',
    register(server) {
      server.route([
        { method: 'GET', path: '/workbench', ...workbenchController }
      ])
    }
  }
}
