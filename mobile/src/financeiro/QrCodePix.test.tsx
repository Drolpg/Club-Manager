import { isHiddenFromAccessibility, render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { QrCodePix } from './QrCodePix'

const SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 29 29">' +
  '<path fill="#000000" d="M4 4h1v1h-1zM5 4h1v1h-1zM8 6h1v1h-1z"/></svg>'

const faixas = () =>
  screen
    .getByTestId('qrcode-pix')
    .queryAll((no) => StyleSheet.flatten(no.props.style)?.backgroundColor === '#000000')

describe('QR code do Pix e leitor de tela (RNF-21)', () => {
  it('a imagem com o rótulo continua na árvore de acessibilidade', async () => {
    await render(<QrCodePix svg={SVG} />)

    const imagem = screen.getByRole('image', { name: 'QR Code Pix' })
    expect(isHiddenFromAccessibility(imagem)).toBe(false)
  })

  it('as faixas ficam fora dela', async () => {
    await render(<QrCodePix svg={SVG} />)

    expect(faixas()).toHaveLength(2)
    for (const faixa of faixas()) expect(isHiddenFromAccessibility(faixa)).toBe(true)
  })

  it('o desenho mantém posições, tamanhos e cores', async () => {
    await render(<QrCodePix svg={SVG} />)

    // Módulo de 6 para 29 módulos: quadro de 174.
    expect(StyleSheet.flatten(screen.getByTestId('qrcode-pix').props.style)).toMatchObject({
      width: 174,
      height: 174,
      backgroundColor: '#ffffff',
    })
    expect(faixas().map((faixa) => StyleSheet.flatten(faixa.props.style))).toEqual([
      { position: 'absolute', left: 24, top: 24, width: 12, height: 6, backgroundColor: '#000000' },
      { position: 'absolute', left: 48, top: 36, width: 6, height: 6, backgroundColor: '#000000' },
    ])
  })
})
