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
import {
  convert_mat_to_base64,
  open_tool_sync,
  predict_tool_sync,
} from '../../../functions'

export class ReaderTool extends Node {
  constructor(attributes, options) {
    super(attributes, options)
  }

  defaults() {
    const defaults = super.defaults()
    return util.defaultsDeep(
      {
        type: 'processor.ReaderTool',
        name: 'Reader Tool',
        group: 'reader_tools',
        size: {
          width: 200,
          height: calculateHeight(2),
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
            name: 'ReaderToolOutput',
            type: 'string',
          },
        ],
      },
      defaults,
    )
  }

  action() {
    return __awaiter(this, void 0, void 0, function* () {
      const { image } = this.properties
      this.properties.readertooloutput = ''

      if (!image) {
        return [null, null]
      }

      try {
        const readertoolid = 'ReaderTool'
        if (!open_tool_sync(readertoolid)) {
          return [null, null]
        }
        let base64_image = convert_mat_to_base64(image)
        const output_tool = predict_tool_sync(readertoolid, base64_image)
        this.properties.readertooloutput = output_tool
        return [image, output_tool]
      } catch (error) {
        console.error('error', error)
        return [null, null]
      }
    })
  }

  getInspectorConfig() {
    const nodeConfig = super.getInspectorConfig()
    return util.defaultsDeep(
      {
        groups: {
          readertool: { label: 'ReaderTool', index: 5 },
        },
        inputs: {
          properties: {
            readertooloutput: {
              type: 'text',
              label: 'ReaderToolOutput',
              group: 'ReaderTool',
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
    return super.getFileAttributes()
  }
}
