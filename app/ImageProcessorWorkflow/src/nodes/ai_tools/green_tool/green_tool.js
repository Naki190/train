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
  get_tools_sync,
} from '../../../functions'

export class GreenTool extends Node {
  constructor(attributes, options) {
    super(attributes, options)
    this.on('change', (el, options) => {
      if (!options.inspector && !options.commandManager) return

      if (
        options.propertyPath === 'properties/greentoolid'
      ) {
        App.processor.process(this.id)
      }
    })
  }

  defaults() {
    const defaults = super.defaults()
    return util.defaultsDeep(
      {
        type: 'processor.GreenTool',
        name: 'Green Tool',
        group: 'green_tools',
        size: {
          width: 200,
          height: calculateHeight(4),
        },
        inputSettings: [
          {
            name: 'Image',
            type: 'image',
            property: 'image',
          }
        ],
        outputSettings: [
          {
            name: 'Image',
            type: 'image',
            property: 'image',
          },
          {
            name: 'GreenToolOutput',
            type: 'string',
          },
          {
            name: 'GreenToolID',
            type: 'string',
          },
          {
            name: 'ExportData',
            type: 'boolean',
            property: 'export_data',
            default: false,
          }

        ],
      },
      defaults,
    )
  }

  action() {
    return __awaiter(this, void 0, void 0, function* () {
      const { image, greentoolid } = this.properties
      let export_data = true
      if (!greentoolid || greentoolid === '') {
        export_data = false
      }
      if (!image || !greentoolid || greentoolid === '') {
        return [null, null, greentoolid, export_data]
      }

      try {
        if (!open_tool_sync(greentoolid)) {
          return [null, null, greentoolid, export_data]
        }
        let base64_image = convert_mat_to_base64(image)
        const output_tool = predict_tool_sync(greentoolid, base64_image)
        this.properties.greentooloutput = output_tool
        return [image, output_tool, greentoolid, export_data]
      } catch (error) {
        console.error('error', error)
        return [null, null, null, export_data]
      }
    })
  }

  getInspectorConfig() {
    const nodeConfig = super.getInspectorConfig()
    let models = get_tools_sync('Green Tool')
    this.action()
    return util.defaultsDeep(
      {
        groups: {
          greentool: { label: 'GreenTool', index: 5 },
        },
        inputs: {
          properties: {
            greentoolid: {
              type: 'select-box',
              label: 'GreenToolID',
              width: '204',
              options: models.map((model) => ({ content: model })),
              group: 'GreenTool',
            },
            greentooloutput: {
              type: 'text',
              label: 'GreenToolOutput',
              group: 'GreenToolOutput',
              attrs: {
                '.text': {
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
    return super.getFileAttributes().concat(['properties/greentoolid'])
  }
}
