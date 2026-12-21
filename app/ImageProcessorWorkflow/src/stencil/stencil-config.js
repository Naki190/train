import { dia } from '@joint/plus'
import { createNodeByType } from '../nodes/node-helper'

class StencilElement extends dia.Element {
  constructor() {
    super(...arguments)

    this.markup = [
      {
        tagName: 'image',
        selector: 'icon',
      },
      {
        tagName: 'text',
        selector: 'label',
        className: 'stencil-label',
      },
    ]
  }

  defaults() {
    return Object.assign(Object.assign({}, super.defaults), {
      type: 'StencilElement',
      size: { width: 150, height: 20 },
      attrs: {
        icon: {
          x: 0,
          y: 0,
          width: 24,
          height: 24,
          cursor: 'pointer',
        },
        label: {
          x: 12,
          y: 35,
          textAnchor: 'middle',
          textVerticalAnchor: 'middle',
          fill: '#cad8e3',
          fontSize: 12,
          cursor: 'pointer',
        },
      },
    })
  }
}

function createStencilElement(type) {
  const node = createNodeByType(type)

  const icon = `workflow_assets/stencil/icons/${type}.png`

  const element = new StencilElement({
    node: node,
    attrs: {
      icon: {
        href: icon,
      },
      label: {
        fill: 'black',
        text: node.get('name'),
      },
    },
  })

  return element
}

export function getStencilGroups() {
  return {
    basic: { index: 1, label: 'Basic' },
    dataset: { index: 2, label: 'Dataset' },
    filters: { index: 3, label: 'Filters' },
    transform: { index: 4, label: 'Transform' },
    inputs: { index: 5, label: 'Inputs' },
    outputs: { index: 6, label: 'Outputs' },
    // math: { index: 6, label: 'Math' },
    green_tools: { index: 7, label: 'Green Tools' },
    blue_tools: { index: 8, label: 'Blue Tools' },
    red_tools: { index: 9, label: 'Red Tools' },
    seg_tools: { index: 10, label: 'Seg Tools' },
    reader_tools: { index: 11, label: 'Reader Tools' },
    cv_tools: { index: 12, label: 'CV Tools' },
  }
}

export function getStencilConfig() {
  return {
    basic: [
      createStencilElement('processor.Upload'),
      createStencilElement('processor.Display'),
      createStencilElement('processor.AIDisplay'),
      createStencilElement('processor.Properties'),
    ],
    dataset: [
      createStencilElement('processor.LoadDataset'),
      createStencilElement('processor.RegisterData'),
      createStencilElement('processor.ExportImage'),
      createStencilElement('processor.LoadClassName'),
    ],
    filters: [
      createStencilElement('processor.Grayscale'),
      createStencilElement('processor.Blur'),
      createStencilElement('processor.ColorMasker'),
      createStencilElement('processor.ApplyMask'),
      createStencilElement('processor.Invert'),
      
    ],
    transform: [
      createStencilElement('processor.Flip'),
      createStencilElement('processor.Rotate'),
      createStencilElement('processor.Resize'),
      createStencilElement('processor.Crop'),
      createStencilElement('processor.Threshold'),
      createStencilElement('processor.AlignTool'),
    ],
    inputs: [
      createStencilElement('processor.TextInput'),
      createStencilElement('processor.NumberInput'),
      createStencilElement('processor.NumberSlider'),
      createStencilElement('processor.BooleanInput'),
      createStencilElement('processor.ColorInput'),
    ],
    outputs: [
      createStencilElement('processor.MatchString'),
      createStencilElement('processor.MatchBoolean'),
      createStencilElement('processor.FinalBoolean'),
    ],
    math: [
      createStencilElement('processor.Addition'),
      createStencilElement('processor.Division'),
      createStencilElement('processor.Multiplication'),
      createStencilElement('processor.Subtraction'),
    ],
    green_tools: [
      createStencilElement('processor.GreenTool'),
      createStencilElement('processor.FilterGreenTool'),
    ],
    blue_tools: [
      createStencilElement('processor.BlueTool'),
      createStencilElement('processor.FilterBlueTool'),
    ],
    red_tools: [
      createStencilElement('processor.RedTool'),
      createStencilElement('processor.FilterRedTool'),
    ],
    seg_tools: [
      createStencilElement('processor.SegTool'),
      createStencilElement('processor.FilterSegTool'),
    ],
    reader_tools: [
      createStencilElement('processor.ReaderTool'),
      createStencilElement('processor.FilterReaderTool'),
      createStencilElement('processor.QRTool'),
    ],
    cv_tools: [
      createStencilElement('processor.FindContourTool'),
      createStencilElement('processor.FilterFindContourTool'),
    ],
  }
}
