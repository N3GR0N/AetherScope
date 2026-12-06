---
name: "AetherScope"
description: "Sistema de diseño de precisión instrumental para el observatorio astronómico web AetherScope, basado en neutros grafito de alto contraste, tipografía neo-grotesca con cifras tabulares y paneles flotantes contenidos."
---

## Overview

AetherScope es un instrumento científico de observación astronómica en el navegador. La interfaz adopta un lenguaje visual minimalista, sobrio y de precisión de laboratorio, inspirado en la claridad espacial de los sistemas de Apple y Google. El mapa real del cielo es siempre el protagonista absoluto; la interfaz se retira a paneles flotantes perimetrales y se oculta cuando no es necesaria.

La personalidad del sistema es precisa, técnica y silenciosa: sin ornamentos decorativos, sin brillos ni degradados, y con jerarquía estricta basada en luminancia, bordes finos de 1px y tipografía calibrada. Todo el contenido de la interfaz se redacta en español técnico claro.

### Do's and Don'ts

- **Usar neutros puros de grafito**: Diferenciar planos mediante pasos sutiles de luminancia y bordes finos de 1px (`outline-variant`), nunca con sombras pesadas.
- **Usar acento invertido (blanco hueso sobre grafito)**: Reservar `primary` (`#F4F4F5` con `on-primary: #0C0D0F`) para la acción principal, estado activo y foco.
- **Usar cifras tabulares (`tabular-nums`)**: Toda coordenada, redshift, distancia, porcentaje o dimensión de campo debe usar `font-mono` con `tabular-nums`.
- **Prohibido**: Amarillo, ámbar, dorado, celeste, azul cielo, cian, violeta, púrpura, magenta, colores neón, degradados de cualquier tipo, glows, sombras exageradas, fondos con nebulosas o auroras decorativas, emojis e iconografía recargada.
- **Prohibido en tipografía**: No usar textos en mayúsculas con `letter-spacing` exagerado en etiquetas o secciones; reservar el espaciado entre letras amplio exclusivamente para el wordmark `AETHERSCOPE`.

## Colors

Paleta casi monocromática sobre negro grafito profundo (`#0C0D0F`, nunca `#000000` puro para evitar halación), con texto principal en blanco hueso (`#F4F4F5`) y secundario en gris neutro legible (`#A1A4AA`), garantizando contraste WCAG AA en cada par superficie/texto. Los colores funcionales (`error`, `success`) se limitan estrictamente a estados de fallo, validación o disponibilidad de sensores.

```yaml
colors:
  primary: "#F4F4F5"
  on-primary: "#0C0D0F"
  secondary: "#23252A"
  on-secondary: "#F4F4F5"
  surface: "#0C0D0F"
  surface-dim: "#090A0B"
  surface-container-low: "#131417"
  surface-container: "#1A1B1F"
  surface-container-high: "#23252A"
  surface-container-highest: "#2C2E34"
  on-surface: "#F4F4F5"
  on-surface-variant: "#A1A4AA"
  outline: "#52555C"
  outline-variant: "#2A2C32"
  error: "#E56B6B"
  on-error: "#101010"
  success: "#4EA37A"
  on-success: "#131313"
```

## Typography

Sistema dual con **Instrument Sans** para titulares e interfaz y **Spline Sans Mono** para telemetría, coordenadas J2000.0, bandas espectrales y códigos de catálogo. Los titulares usan tracking ligeramente ajustado (`-0.02em`) e interlineado compacto; los datos numéricos aplican `tabular-nums` para evitar desplazamiento lateral en actualizaciones en vivo. Los íconos utilizan Material Symbols Outlined con trazo fino (`wght: 300`).

```yaml
typography:
  display-lg:
    fontFamily: "Instrument Sans"
    fontSize: 40px
    fontWeight: 500
    lineHeight: 44px
    letterSpacing: -0.8px
  display-lg-mobile:
    fontFamily: "Instrument Sans"
    fontSize: 28px
    fontWeight: 500
    lineHeight: 32px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Instrument Sans"
    fontSize: 24px
    fontWeight: 500
    lineHeight: 30px
    letterSpacing: -0.4px
  headline-md:
    fontFamily: "Instrument Sans"
    fontSize: 18px
    fontWeight: 500
    lineHeight: 24px
    letterSpacing: -0.25px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 15px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: -0.1px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.1px
  mono-lg:
    fontFamily: "Spline Sans Mono"
    fontSize: 22px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: -0.3px
  mono-md:
    fontFamily: "Spline Sans Mono"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Spline Sans Mono"
    fontSize: 11px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
  wordmark:
    fontFamily: "Instrument Sans"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 3px
```

## Layout & Spacing

El observatorio principal utiliza un lienzo de pantalla completa (`100vh`) sin scroll, con paneles flotantes anclados en las cuatro esquinas manteniendo márgenes perimetrales constantes de `20px` en desktop (`1280px`) y `12px` en móvil (`390px`). Las vistas secundarias (Laboratorio Espectroscópico, Perfil de Operador, Estados del Sistema) emplean una retícula fluida de 12 columnas en desktop y 1 columna en móvil sobre una escala base de `4px`.

```yaml
spacing:
  unit-1: 4px
  unit-2: 8px
  unit-3: 12px
  unit-4: 16px
  unit-5: 20px
  unit-6: 24px
  unit-8: 32px
  unit-12: 48px
```

## Elevation & Depth

Jerarquía definida por luminancia de superficie y bordes finos de 1px (`outline-variant`), sin sombras dramáticas ni resplandores. Únicamente los paneles que flotan directamente sobre el mapa del cielo (`observatorio`, `dossier`, `catálogo`) aplican un desenfoque muy contenido (`backdrop-blur-md`) sobre `surface-container` al 85% de opacidad para preservar la legibilidad de la telemetría sin ocultar la profundidad estelar.

## Shapes

Geometría sobria y precisa: radios de `8px` para controles interactivos e inputs, `12px` para tarjetas y paneles flotantes, `16px` para modales centrados y `9999px` exclusivamente para píldoras de navegación o estado.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Transiciones rápidas y con propósito (`150ms`–`240ms`, `ease-out`), restringidas a `transform`, `opacity` y `color` para comunicar continuidad espacial o cambios de estado de instrumento (selección de banda espectral, apertura de dossier, indicador de navegación). Sin bucles ni animaciones decorativas; respetar `prefers-reduced-motion`.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

Tono científico, sobrio y directo, propio de un instrumento de laboratorio. Toda la interfaz se redacta en español usando mayúscula inicial de oración ("Analizar sector", "Fijar objetivo", "Sin conexión con los servidores de datos"). Las acciones usan verbos concretos que describen el resultado. Cuando un dato no está calculado o disponible, se indica explícitamente ("no calculable", "no disponible") en lugar de inventar cifras.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Modal** → `@components/modal.html` — `modal-standard`, `modal-alert`, `modal-drawer`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
