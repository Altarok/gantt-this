import {debug} from '../util/debug'

export function openColorPicker(initialColor: string | undefined,
                                onChange: (hexColor?: string) => void,
                                x: number,
                                y: number): void {

  debug.log(`openColorPicker >> at ${x},${y}`)

  const input = window.document.createElement('input')
  input.type = 'color'
  input.value = normalizeHex(initialColor)
  input.style.position = 'fixed'
  input.style.left = `${Math.round(x)}px`
  input.style.top = `${Math.round(y)}px`
  input.style.opacity = '0.001'

  const cleanup = () => {
    input.remove()
  }

  input.addEventListener('input', () => {
    onChange(input.value)
  })

  input.addEventListener('change', () => {
    onChange(input.value)
    cleanup()
  })

  input.addEventListener('blur', cleanup, {once: true})

  window.document.body.appendChild(input)
  input.focus({preventScroll: true})
  input.click()
}

function normalizeHex(color?: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(color ?? '') ? color! : '#3b82f6'
}
