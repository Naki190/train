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
import { Node, calculateHeight } from '../node'
import * as cv from '@techstark/opencv-js'
import { App } from '../../app'
import { convert_mat_to_base64, predict_cv_tool_sync } from '../../functions'

export class AlignTool extends Node {
  constructor(attributes, options) {
    super(attributes, options)

    this.on('change', (el, options) => {
      if (!options.inspector && !options.commandManager) return

      if (options.propertyPath === 'properties/output_tool') {
        App.processor.process(this.id)
      }
    })
  }

  defaults() {
    const defaults = super.defaults()
    return util.defaultsDeep(
      {
        type: 'processor.AlignTool',
        name: 'Align',
        group: 'cv_tools',
        properties: {},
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
          {
            name: 'OutputTool',
            type: 'string',
            property: 'output_tool',
          },
        ],
        outputSettings: [
          {
            name: 'Image',
            type: 'image',
          },
        ],
      },
      defaults,
    )
  }

  action() {
    return __awaiter(this, void 0, void 0, function* () {
      const { image, output_tool } = this.properties
      if (!image || !(image instanceof cv.Mat) || !output_tool || output_tool === '') {
        return [null]
      }
      try {
        const tool_name = 'AlignTool'
        let base64_image = convert_mat_to_base64(image)
        const output = predict_cv_tool_sync(tool_name, base64_image, {
          output_tool: output_tool,
        })
        return new Promise((resolve) => {
          const canvas = document.createElement('canvas')
          const new_image = new Image()
          new_image.src = 'data:image/png;base64,' + output.image
          new_image.onload = () => {
            canvas.width = new_image.width
            canvas.height = new_image.height
            const ctx = canvas.getContext('2d')
            ctx.drawImage(new_image, 0, 0)

            if (canvas.width === 0 || canvas.height === 0) {
              resolve([null])
              return
            }
            const output_image = cv.imread(canvas)
            resolve([output_image])
          }

          new_image.onerror = () => {
            resolve([null])
          }
        })
      } catch (error) {
        console.error('Align error:', error)
        return [null]
      }
    })
  }

  getInspectorConfig() {
    const nodeConfig = super.getInspectorConfig()
    return util.defaultsDeep(
      {
        groups: {
          contour: {
            label: 'Contour Settings',
            index: 2,
          },
        },
        inputs: {
          properties: {
            output_tool: {
              type: 'text',
              group: 'OutputTool',
              label: 'OutputTool',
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
    return super.getFileAttributes().concat(['properties/output_tool'])
  }
}
