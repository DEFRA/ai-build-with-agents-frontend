// The recording of the mission page described in 3.10. Set to null to show a screenshot instead.
export const CLIP = {
  video: 'src/client/images/mission-clip.mp4',
  poster: 'src/client/images/mission-clip.jpg'
}

/**
 * The public home page: what the squad is, how it is kept safe, and what comes next.
 */
export const homeController = {
  handler(_request, h) {
    return h.view('home/index', {
      pageTitle: 'A squad of AI agents, with people in charge',
      clip: CLIP
    })
  }
}
