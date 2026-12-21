var __awaiter =
  (this && this.__awaiter) ||
  function (thisArg, _arguments, P, generator) {
    function adopt(value) {
      return value instanceof P
        ? value
        : new P(function (resolve) {
          resolve(value)
        })
    }
    return new (P || (P = Promise))(function (resolve, reject) {
      function fulfilled(value) {
        try {
          step(generator.next(value))
        } catch (e) {
          reject(e)
        }
      }
      function rejected(value) {
        try {
          step(generator['throw'](value))
        } catch (e) {
          reject(e)
        }
      }
      function step(result) {
        result.done
          ? resolve(result.value)
          : adopt(result.value).then(fulfilled, rejected)
      }
      step((generator = generator.apply(thisArg, _arguments || [])).next())
    })
  }
import { util } from '@joint/plus'
import { Node, calculateHeight } from '../../node'
import { App } from '../../../app'
import {
  convert_mat_to_base64,
  open_tool_sync,
  predict_tool_sync,
} from '../../../functions'

export class QRTool extends Node {
  preinitialize() {
    super.preinitialize()
  }
  constructor(attributes, options) {
    super(attributes, options)
  }

  defaults() {
    const defaults = super.defaults()
    return util.defaultsDeep(
      {
        type: 'processor.QRTool',
        name: 'QR Tool',
        group: 'reader_tools',
        size: {
          width: 200,
          height: calculateHeight(4),
        },
        inputSettings: [
          {
            name: 'Image',
            type: 'image',
            property: 'image',
          },
        ],
        outputSettings: [
          {
            name: 'Image',
            type: 'image',
            property: 'image',
          },
          {
            name: 'QRToolOutput',
            type: 'string',
          },
          {
            name: 'Text',
            type: 'string',
          },
          {
            name: 'Status',
            type: 'boolean',
          },
        ],
      },
      defaults,
    )
  }

  action() {
    return __awaiter(this, void 0, void 0, function* () {
      const { image } = this.properties
      this.properties.qrtooloutput = ''
      this.properties.status = false
      this.properties.text = ''
      if (!image) {
        return [null, null, null, false]
      }

      try {
        const qrtoolid = 'QRTool'
        if (!open_tool_sync(qrtoolid)) {
          return [null, null, null, false]
        }
        let base64_image = convert_mat_to_base64(image)
        const output_tool = predict_tool_sync(qrtoolid, base64_image)
        if (!output_tool) {
          return [null, null, null, false]
        }
        this.properties.qrtooloutput = output_tool
        const match = output_tool.match(/'text':\s*'([^']+)'/)
        const text = match ? match[1] : ''
        this.properties.text = text
        this.properties.status = true
        return [image, output_tool, text, true]
      } catch (error) {
        console.error('error', error)
        this.properties.status = false
        return [null, null, null, false]
      }
    })
  }

  getInspectorConfig() {
    const nodeConfig = super.getInspectorConfig()
    return util.defaultsDeep(
      {
        groups: {
          qrtool: { label: 'QRTool', index: 5 },
        },
        inputs: {
          properties: {
            qrtooloutput: {
              type: 'text',
              label: 'QRToolOutput',
              group: 'QRTool',
              attrs: {
                '.text': {
                  disabled: !0,
                },
              },
            },
            text: {
              type: 'text',
              label: 'Text',
              group: 'QRTool',
            },
            status: {
              type: 'toggle',
              label: 'Status',
              group: 'QRTool',
              attrs: {
                '.toggle': {
                  disabled: !0,
                },
              },
            },
          },
        },
      },
      nodeConfig,
    )
  }

  getFileAttributes() {
    return super.getFileAttributes()
  }
}
