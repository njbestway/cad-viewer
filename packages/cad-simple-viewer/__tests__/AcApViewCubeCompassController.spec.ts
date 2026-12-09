/**
 * @jest-environment jsdom
 */
import {
  AcApViewCubeCompassController,
  type AcApViewCubeCompassHost
} from '../src/view/AcApViewCubeCompassController'
import { AcApViewCubeCompassOverlay } from '../src/view/AcApViewCubeCompassOverlay'
import { acapViewCubeOrientationFromDirection } from '../src/view/AcApViewCubeOrientation'

jest.mock('../src/service/AcApUcsService', () => ({
  AcApUcsService: {
    getCurrentName: jest.fn(() => 'Other drawing'),
    listUcsNames: jest.fn(() => [{ name: 'Other drawing', kind: 'named' }])
  },
  UCS_WORLD_NAME: 'World',
  UCS_PREVIOUS_NAME: 'Previous',
  UCS_UNNAMED_NAME: 'Unnamed'
}))

describe('ViewCube navigation gate', () => {
  const orientation = {
    directionFromTarget: { x: 0, y: 0, z: 1 },
    up: { x: 0, y: 1, z: 0 }
  }

  function dispatchPointer(
    target: EventTarget,
    type: string,
    x: number,
    y: number
  ): MouseEvent {
    const event = new MouseEvent(type, {
      button: 0,
      bubbles: true,
      cancelable: true,
      clientX: x,
      clientY: y
    })
    Object.defineProperty(event, 'pointerId', { value: 1 })
    target.dispatchEvent(event)
    return event
  }

  beforeEach(() => {
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.useRealTimers()
    jest.restoreAllMocks()
  })

  it('shows only World for a snapshot without a live drawing database', () => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    const overlay = new AcApViewCubeCompassOverlay(container)
    const controller = new AcApViewCubeCompassController(overlay, {
      getViewOrientation: () => orientation,
      setViewOrientation: jest.fn(),
      isModelSpace: () => true,
      worldOnly: true,
      getWidth: () => 800,
      getCanvas: () => document.createElement('canvas')
    })
    try {
      controller.sync()
      dispatchPointer(
        overlay.element.querySelector('[data-action="ucs-menu"]')!,
        'pointerdown',
        0,
        0
      )
      const menu = document.querySelector('.ml-viewcube-ucs-menu')!
      expect(menu.textContent).not.toContain('Other drawing')
      expect(menu.querySelectorAll('[role="menuitem"]')).toHaveLength(2)
    } finally {
      controller.dispose()
      overlay.dispose()
      container.remove()
    }
  })

  it('keeps the cube visible and allows preset views while orbit is disabled', () => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    const overlay = new AcApViewCubeCompassOverlay(container)
    let freeOrbitEnabled = false
    const setViewOrientation = jest.fn()
    const host: AcApViewCubeCompassHost = {
      getViewOrientation: () => orientation,
      setViewOrientation,
      isModelSpace: () => true,
      isFreeOrbitEnabled: () => freeOrbitEnabled,
      isCompassEnabled: () => true,
      getWidth: () => 800,
      getCanvas: () => document.createElement('canvas')
    }
    const controller = new AcApViewCubeCompassController(overlay, host)
    let frame: FrameRequestCallback | undefined
    jest.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
      frame = callback
      return 1
    })
    jest.spyOn(window, 'cancelAnimationFrame')
    const home = overlay.element.querySelector('[data-action="home"]')!

    try {
      controller.sync()
      expect(overlay.element.style.display).toBe('block')
      home.dispatchEvent(
        new MouseEvent('pointerdown', { button: 0, bubbles: true })
      )
      expect(window.requestAnimationFrame).toHaveBeenCalledTimes(1)
      frame?.(performance.now() + 220)
      expect(setViewOrientation).toHaveBeenCalledWith(orientation, {
        persistVportTwist: true
      })

      const part = overlay.element.querySelector(
        '[data-action="part"]'
      ) as SVGElement
      dispatchPointer(part, 'pointerdown', 20, 20)
      dispatchPointer(window, 'pointerup', 20, 20)
      expect(window.requestAnimationFrame).toHaveBeenCalledTimes(2)
      frame?.(performance.now() + 220)
      expect(setViewOrientation).toHaveBeenCalled()

      freeOrbitEnabled = true
      controller.sync()
      home.dispatchEvent(
        new MouseEvent('pointerdown', { button: 0, bubbles: true })
      )
      expect(window.requestAnimationFrame).toHaveBeenCalledTimes(3)

      freeOrbitEnabled = false
      controller.sync()
      expect(window.cancelAnimationFrame).toHaveBeenCalled()
      expect(overlay.element.style.display).toBe('block')
    } finally {
      controller.dispose()
      overlay.dispose()
      container.remove()
    }
  })

  it('ignores cube and compass drag rotation while free orbit is disabled', () => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    const overlay = new AcApViewCubeCompassOverlay(container)
    const host: AcApViewCubeCompassHost = {
      getViewOrientation: () => orientation,
      setViewOrientation: jest.fn(),
      isModelSpace: () => true,
      isFreeOrbitEnabled: () => false,
      getWidth: () => 800,
      getCanvas: () => document.createElement('canvas')
    }
    const controller = new AcApViewCubeCompassController(overlay, host)

    try {
      controller.sync()
      const cube = overlay.element.querySelector('[data-action="cube"]')!
      const ring = overlay.element.querySelector('[data-action="ring"]')!

      dispatchPointer(cube, 'pointerdown', 10, 10)
      dispatchPointer(window, 'pointermove', 30, 30)
      dispatchPointer(window, 'pointerup', 30, 30)
      dispatchPointer(ring, 'pointerdown', 50, 50)
      dispatchPointer(window, 'pointermove', 70, 50)
      dispatchPointer(window, 'pointerup', 70, 50)

      expect(host.setViewOrientation).not.toHaveBeenCalled()
    } finally {
      controller.dispose()
      overlay.dispose()
      container.remove()
    }
  })

  it('uses top as Home and retains a custom Home orientation', () => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    const overlay = new AcApViewCubeCompassOverlay(container)
    const setViewOrientation = jest.fn()
    const host: AcApViewCubeCompassHost = {
      getViewOrientation: () => orientation,
      setViewOrientation,
      isModelSpace: () => true,
      isFreeOrbitEnabled: () => true,
      getWidth: () => 800,
      getCanvas: () => document.createElement('canvas')
    }
    const controller = new AcApViewCubeCompassController(overlay, host)
    let frame: FrameRequestCallback | undefined
    jest.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
      frame = callback
      return 1
    })
    const home = overlay.element.querySelector('[data-action="home"]')!

    try {
      dispatchPointer(home, 'pointerdown', 0, 0)
      frame?.(performance.now() + 220)
      expect(setViewOrientation).toHaveBeenLastCalledWith(orientation, {
        persistVportTwist: true
      })

      const custom = {
        directionFromTarget: { x: 0, y: -1, z: 0 },
        up: { x: 0, y: 0, z: 1 }
      }
      controller.setHomeOrientation(custom)
      dispatchPointer(home, 'pointerdown', 0, 0)
      frame?.(performance.now() + 220)
      expect(setViewOrientation).toHaveBeenLastCalledWith(custom, {
        persistVportTwist: true
      })
    } finally {
      controller.dispose()
      overlay.dispose()
      container.remove()
    }
  })

  it('allows free-orbit drag rotation while enabled', () => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    const overlay = new AcApViewCubeCompassOverlay(container)
    const host: AcApViewCubeCompassHost = {
      getViewOrientation: () => orientation,
      setViewOrientation: jest.fn(),
      isModelSpace: () => true,
      isFreeOrbitEnabled: () => true,
      getWidth: () => 800,
      getCanvas: () => document.createElement('canvas')
    }
    const controller = new AcApViewCubeCompassController(overlay, host)

    try {
      controller.sync()
      const cube = overlay.element.querySelector('[data-action="cube"]')!
      expect(cube.getAttribute('data-action')).toBe('cube')
      expect(overlay.hitFromEventTarget(cube)).toEqual({ kind: 'cube' })
      const down = dispatchPointer(cube, 'pointerdown', 10, 10)
      expect(down.button).toBe(0)
      expect(down.defaultPrevented).toBe(true)
      const move = dispatchPointer(window, 'pointermove', 30, 30)
      expect(move.defaultPrevented).toBe(true)
      expect(host.setViewOrientation).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          continueGesture: true,
          freeOrbitGesture: true
        })
      )
    } finally {
      controller.dispose()
      overlay.dispose()
      container.remove()
    }
  })

  it('ends the ViewCube gesture when an in-flight animation is aborted', () => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    const overlay = new AcApViewCubeCompassOverlay(container)
    const endViewCubeGesture = jest.fn()
    const host: AcApViewCubeCompassHost = {
      getViewOrientation: () => orientation,
      setViewOrientation: jest.fn(),
      endViewCubeGesture,
      isModelSpace: () => true,
      isFreeOrbitEnabled: () => true,
      isCompassEnabled: () => true,
      getWidth: () => 800,
      getCanvas: () => document.createElement('canvas')
    }
    const controller = new AcApViewCubeCompassController(overlay, host)
    jest.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 1)
    jest.spyOn(window, 'cancelAnimationFrame')
    const home = overlay.element.querySelector('[data-action="home"]')!

    try {
      dispatchPointer(home, 'pointerdown', 0, 0)
      expect(window.requestAnimationFrame).toHaveBeenCalled()
      // Hiding the compass mid-animation must restore navigation LOD.
      host.isCompassEnabled = () => false
      controller.sync()
      expect(window.cancelAnimationFrame).toHaveBeenCalled()
      expect(endViewCubeGesture).toHaveBeenCalledTimes(1)
    } finally {
      controller.dispose()
      overlay.dispose()
      container.remove()
    }
  })
})

describe('ViewCube hover highlight', () => {
  const topOrientation = {
    directionFromTarget: { x: 0, y: 0, z: 1 },
    up: { x: 0, y: 1, z: 0 }
  }

  function hoverTargets(overlay: AcApViewCubeCompassOverlay) {
    return overlay.element.querySelectorAll(
      '.ml-viewcube-compass__hover [data-hover-part]'
    )
  }

  function createViewCube(orientation: {
    directionFromTarget: { x: number; y: number; z: number }
    up: { x: number; y: number; z: number }
  }) {
    const container = document.createElement('div')
    document.body.appendChild(container)
    const overlay = new AcApViewCubeCompassOverlay(container)
    const controller = new AcApViewCubeCompassController(overlay, {
      getViewOrientation: () => orientation,
      setViewOrientation: jest.fn(),
      isModelSpace: () => true,
      getWidth: () => 800,
      getCanvas: () => document.createElement('canvas')
    })
    controller.sync()
    return { controller, overlay, container }
  }

  it('highlights the face center region on face hover and clears on leave', () => {
    const { controller, overlay, container } = createViewCube(topOrientation)
    try {
      const topFace = overlay.element.querySelector('[data-part="top"]')!
      topFace.dispatchEvent(new MouseEvent('pointermove', { bubbles: true }))
      expect(hoverTargets(overlay)).toHaveLength(1)
      expect(hoverTargets(overlay)[0].getAttribute('data-hover-part')).toBe(
        'top'
      )

      overlay.element.dispatchEvent(
        new MouseEvent('pointerleave', { bubbles: false })
      )
      expect(hoverTargets(overlay)).toHaveLength(0)
    } finally {
      controller.dispose()
      overlay.dispose()
      container.remove()
    }
  })

  it('clears the highlight when hovering a non-part zone', () => {
    const { controller, overlay, container } = createViewCube(topOrientation)
    try {
      const topFace = overlay.element.querySelector('[data-part="top"]')!
      topFace.dispatchEvent(new MouseEvent('pointermove', { bubbles: true }))
      expect(hoverTargets(overlay)).toHaveLength(1)

      const pad = overlay.element.querySelector('[data-action="cube"]')!
      pad.dispatchEvent(new MouseEvent('pointermove', { bubbles: true }))
      expect(hoverTargets(overlay)).toHaveLength(0)
    } finally {
      controller.dispose()
      overlay.dispose()
      container.remove()
    }
  })

  it('highlights narrow edge bands on the front-facing faces of an edge', () => {
    // Isometric direction (+1, +1, +1) shows the top / back / right faces.
    const iso = acapViewCubeOrientationFromDirection({ x: 1, y: 1, z: 1 })!
    const { controller, overlay, container } = createViewCube(iso)
    try {
      // One band per adjacent front-facing face (top and back).
      const targets = overlay.element.querySelectorAll(
        '[data-action="part"][data-part="top-back"]'
      )
      expect(targets.length).toBe(2)

      targets[targets.length - 1].dispatchEvent(
        new MouseEvent('pointermove', { bubbles: true })
      )
      expect(hoverTargets(overlay)).toHaveLength(2)
      const edgePolys = Array.from(hoverTargets(overlay))
      for (const poly of edgePolys) {
        expect(poly.getAttribute('data-hover-part')).toBe('top-back')
      }
    } finally {
      controller.dispose()
      overlay.dispose()
      container.remove()
    }
  })

  it('highlights a small square per adjacent face for corners', () => {
    const iso = acapViewCubeOrientationFromDirection({ x: 1, y: 1, z: 1 })!
    const { controller, overlay, container } = createViewCube(iso)
    try {
      // One square per adjacent front-facing face (top, back and right).
      const targets = overlay.element.querySelectorAll(
        '[data-action="part"][data-part="top-back-right"]'
      )
      expect(targets.length).toBe(3)

      targets[targets.length - 1].dispatchEvent(
        new MouseEvent('pointermove', { bubbles: true })
      )
      expect(hoverTargets(overlay)).toHaveLength(3)
      const cornerPolys = Array.from(hoverTargets(overlay))
      for (const poly of cornerPolys) {
        expect(poly.getAttribute('data-hover-part')).toBe('top-back-right')
      }
    } finally {
      controller.dispose()
      overlay.dispose()
      container.remove()
    }
  })

  it('uses the AutoCAD 3x3 face partition for hover highlight sizes', () => {
    const { controller, overlay, container } = createViewCube(topOrientation)
    const sizeOf = (poly: Element) => {
      const values = (poly.getAttribute('points') ?? '')
        .split(' ')
        .map(pair => pair.split(',').map(Number))
      const xs = values.map(v => v[0])
      const ys = values.map(v => v[1])
      return {
        width: Math.max(...xs) - Math.min(...xs),
        height: Math.max(...ys) - Math.min(...ys),
        points: values.length
      }
    }
    // CUBE_HALF is 22, so a projected face edge is 44 units long.
    const faceSize = 44
    try {
      // Face: center rectangle, face edge inset by the 20% band on each side.
      overlay.setHoveredPart('top')
      const face = hoverTargets(overlay)[0]
      expect(sizeOf(face).points).toBe(4)
      expect(sizeOf(face).width).toBeCloseTo(faceSize * 0.6, 5)
      expect(sizeOf(face).height).toBeCloseTo(faceSize * 0.6, 5)

      // Edge: a band 20% of the face edge deep, spanning the whole edge.
      overlay.setHoveredPart('top-front')
      const edge = hoverTargets(overlay)
      expect(edge).toHaveLength(1)
      expect(sizeOf(edge[0]).height).toBeCloseTo(faceSize * 0.2, 5)
      expect(sizeOf(edge[0]).width).toBeCloseTo(faceSize, 5)

      // Corner: a 20% × 20% square tucked into the face corner.
      overlay.setHoveredPart('top-front-left')
      const corner = hoverTargets(overlay)
      expect(corner).toHaveLength(1)
      expect(sizeOf(corner[0]).width).toBeCloseTo(faceSize * 0.2, 5)
      expect(sizeOf(corner[0]).height).toBeCloseTo(faceSize * 0.2, 5)
    } finally {
      controller.dispose()
      overlay.dispose()
      container.remove()
    }
  })

  it('drops the highlight while a drag gesture is active', () => {
    const { controller, overlay, container } = createViewCube(topOrientation)
    try {
      const topFace = overlay.element.querySelector('[data-part="top"]')!
      topFace.dispatchEvent(new MouseEvent('pointermove', { bubbles: true }))
      expect(hoverTargets(overlay)).toHaveLength(1)

      topFace.dispatchEvent(
        new MouseEvent('pointerdown', { bubbles: true, button: 0 })
      )
      expect(hoverTargets(overlay)).toHaveLength(0)
    } finally {
      controller.dispose()
      overlay.dispose()
      container.remove()
    }
  })
})
