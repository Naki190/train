import { Display } from './basic/display'
import { AIDisplay } from './basic/ai_display'
import { LoadDataset } from './basic/load_dataset'
import { LoadClassName } from './basic/load_class_name'
import { TextInput } from './inputs/text-input'
import { Grayscale } from './filters/grayscale'
import { Blur } from './filters/blur'
import { NumberInput } from './inputs/number-input'
import { NumberSlider } from './inputs/number-slider'
import { Upload } from './basic/upload-image'
import { ExportImage } from './basic/export_image'
import { Invert } from './filters/invert'
import { BooleanInput } from './inputs/boolean-input'
import { Flip } from './transform/flip'
import { Rotate } from './transform/rotate'
import { ColorMasker } from './transform/color_masker'
import { ApplyMask } from './transform/apply_mask'
import { AlignTool } from './transform/align'
import { Resize } from './transform/resize'
import { Crop } from './transform/crop'
import { ColorInput } from './inputs/color-input'
import { Properties } from './basic/properties'
import { Addition } from './math/addition'
import { Division } from './math/division'
import { Multiplication } from './math/multiplication'
import { Subtraction } from './math/subtraction'
import { Threshold } from './transform/threshold'
import { GreenTool } from './ai_tools/green_tool/green_tool'
import { FilterGreenTool } from './ai_tools/green_tool/filter_green_tool'
import { BlueTool } from './ai_tools/blue_tool/blue_tool'
import { FilterBlueTool } from './ai_tools/blue_tool/filter_blue_tool'
import { RedTool } from './ai_tools/red_tool/red_tool'
import { FilterRedTool } from './ai_tools/red_tool/filter_red_tool'
import { SegTool } from './ai_tools/seg_tool/seg_tool'
import { FilterSegTool } from './ai_tools/seg_tool/filter_seg_tool'

import { ReaderTool } from './ai_tools/reader_tool/reader_tool'
import { FilterReaderTool } from './ai_tools/reader_tool/filter_reader_tool'
import { QRTool } from './ai_tools/reader_tool/qr_tool'
import { MatchString } from './outputs/match_string'
import { MatchBoolean } from './outputs/match_boolean'
import { FinalBoolean } from './outputs/final_boolean'
import { RegisterData } from './basic/register_data'
import { FindContourTool } from './ai_tools/cv_tool/findcontour_tool'
import { FilterFindContourTool } from './ai_tools/cv_tool/filter_findcontour_tool'
export function createNodeByType(type) {
  switch (type) {
    case 'processor.Display':
      return new Display()
    case 'processor.AIDisplay':
      return new AIDisplay()
    case 'processor.LoadDataset':
      return new LoadDataset()
    case 'processor.ExportImage':
      return new ExportImage()
    case 'processor.LoadClassName':
      return new LoadClassName()
    case 'processor.TextInput':
      return new TextInput()
    case 'processor.Grayscale':
      return new Grayscale()
    case 'processor.Blur':
      return new Blur()
    case 'processor.ColorMasker':
      return new ColorMasker()
    case 'processor.ApplyMask':
      return new ApplyMask()
    case 'processor.AlignTool':
      return new AlignTool()
    case 'processor.NumberInput':
      return new NumberInput()
    case 'processor.NumberSlider':
      return new NumberSlider()
    case 'processor.Upload':
      return new Upload()
    case 'processor.Invert':
      return new Invert()
    case 'processor.BooleanInput':
      return new BooleanInput()
    case 'processor.Flip':
      return new Flip()
    case 'processor.Rotate':
      return new Rotate()
    case 'processor.Resize':
      return new Resize()
    case 'processor.Crop':
      return new Crop()
    case 'processor.ColorInput':
      return new ColorInput()
    case 'processor.Properties':
      return new Properties()
    case 'processor.Addition':
      return new Addition()
    case 'processor.Division':
      return new Division()
    case 'processor.Multiplication':
      return new Multiplication()
    case 'processor.Subtraction':
      return new Subtraction()
    case 'processor.Threshold':
      return new Threshold()
    case 'processor.GreenTool':
      return new GreenTool()
    case 'processor.FilterGreenTool':
      return new FilterGreenTool()
    case 'processor.BlueTool':
      return new BlueTool()
    case 'processor.FilterBlueTool':
      return new FilterBlueTool()
    case 'processor.RedTool':
      return new RedTool()
    case 'processor.FilterRedTool':
      return new FilterRedTool()
    case 'processor.SegTool':
      return new SegTool()
    case 'processor.FilterSegTool':
      return new FilterSegTool()
    case 'processor.ReaderTool':
      return new ReaderTool()
    case 'processor.FilterReaderTool':
      return new FilterReaderTool()
    case 'processor.QRTool':
      return new QRTool()
    case 'processor.MatchString':
      return new MatchString()
    case 'processor.MatchBoolean':
      return new MatchBoolean()
    case 'processor.FinalBoolean':
      return new FinalBoolean()
    case 'processor.RegisterData':
      return new RegisterData()
    case 'processor.FindContourTool':
      return new FindContourTool()
    case 'processor.FilterFindContourTool':
      return new FilterFindContourTool()
    default:
      throw new Error('Unknown node')
  }
}

export function createNodeShape(node) {
  const portsIn = node.get('inputSettings').map((input, i) => {
    return {
      group: 'in',
      attrs: {
        portBody: { portIndex: i },
        label: { text: input.name },
      },
    }
  })

  const portsOut = node.get('outputSettings').map((output, i) => {
    return {
      group: 'out',
      attrs: {
        portBody: { portIndex: i },
        label: { text: output.name },
      },
    }
  })

  node.addPorts([...portsIn, ...portsOut])

  const attributes = {
    clipPath: {
      id: 'clip' + node.id,
    },
    nodeHeader: {
      clipPath: `url(#clip${node.id})`,
      class: `node-header ${node.get('group')}`,
    },
    nodeLabel: {
      text: node.get('name'),
      class: `node-label ${node.get('group')}`,
    },
    help: {
      class: `node-help ${node.get('group')}`,
    },
  }

  node.attr(attributes)

  return node
}
