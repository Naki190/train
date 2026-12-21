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
import * as cv from '@techstark/opencv-js'
import { App } from '../../../app'
import { convert_mat_to_base64, predict_cv_tool_sync } from '../../../functions'

export class FindContourTool extends Node {
  constructor(attributes, options) {
    super(attributes, options)

    this.on('change', (el, options) => {
      if (!options.inspector && !options.commandManager) return

      if (
        options.propertyPath === 'properties/load_mode' ||
        options.propertyPath === 'properties/load_method' ||
        options.propertyPath === 'properties/load_topk' ||
        options.propertyPath === 'properties/load_min_area'
      ) {
        App.processor.process(this.id)
      }
    })
  }

  defaults() {
    const defaults = super.defaults()
    return util.defaultsDeep(
      {
        type: 'processor.FindContourTool',
        name: 'Find Contour',
        group: 'cv_tools',
        properties: {
          load_topk: 10,
          load_min_area: 100,
        },
        size: {
          width: 200,
          height: calculateHeight(1),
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
            name: 'OutputContourTool',
            type: 'string',
          },
        ],
      },
      defaults,
    )
  }

  action() {
    return __awaiter(this, void 0, void 0, function* () {
      const {
        image,
        load_mode,
        load_method,
        load_topk,
        load_min_area,
      } = this.properties
      this.properties.output_tool = null
      if (!image || !(image instanceof cv.Mat)) {
        return [null]
      }

      if (!load_mode || !load_method || !load_topk || !load_min_area)
        return [null]

      try {
        const tool_name = 'FindContourTool'
        let base64_image = convert_mat_to_base64(image)
        let data = {
          mode: load_mode,
          method: load_method,
          topk: load_topk,
          min_area: load_min_area,
        }
        const output_tool = predict_cv_tool_sync(tool_name, base64_image, data)
        this.properties.output_tool = output_tool
        return [output_tool]
      } catch (error) {
        console.error('Find contour error:', error)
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
            load_mode: {
              type: 'select-box',
              label: 'Mode',
              group: 'contour',
              options: [
                'RETR_EXTERNAL',
                'RETR_LIST',
                'RETR_CCOMP',
                'RETR_TREE',
              ],
            },
            load_method: {
              type: 'select-box',
              label: 'Method',
              group: 'contour',
              options: ['CHAIN_APPROX_NONE', 'CHAIN_APPROX_SIMPLE'],
            },
            load_topk: {
              type: 'number',
              label: 'TopK',
              group: 'contour',
              min: 1,
              max: 100,
            },
            load_min_area: {
              type: 'number',
              label: 'Min Area',
              group: 'contour',
              min: 0,
              max: 10000000,
            },
            output_tool: {
              type: 'text',
              group: 'OutputContourTool',
              label: 'OutputContourTool',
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
    return super
      .getFileAttributes()
      .concat([
        'properties/load_mode',
        'properties/load_method',
        'properties/load_topk',
        'properties/load_min_area',
      ])
  }
}
