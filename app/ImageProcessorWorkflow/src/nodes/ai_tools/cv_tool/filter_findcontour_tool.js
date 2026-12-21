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
import * as cv from '@techstark/opencv-js'
import {
  convert_mat_to_base64,
  filter_output_tool,
  get_class_names_from_tool,
} from '../../../functions'

export class FilterFindContourTool extends Node {
  preinitialize() {
    super.preinitialize()
  }

  constructor(attributes, options) {
    super(attributes, options)
    this.on('change', (el, options) => {
      if (!options.inspector && !options.commandManager) return
      if (
        options.propertyPath === 'properties/min_area' ||
        options.propertyPath === 'properties/num_objects' ||
        options.propertyPath === 'properties/object_index'
      ) {
        App.processor.process(this.id)
      }
    })
  }
  preinitialize() {
    super.preinitialize()
    const markup = util.svg/* xml */ `
        <foreignObject @selector="foreignObject">
            <div @selector="content" xmlns="http://www.w3.org/1999/xhtml">
                <input type="checkbox" class="toggle" @selector="input"/>
                <span><i></i></span>
            </div>
        </foreignObject>
    `

    this.markup = this.markup.concat(markup)
  }

  defaults() {
    const defaults = super.defaults()
    return util.defaultsDeep(
      {
        type: 'processor.FilterFindContourTool',
        name: 'Filter Find Contour',
        group: 'cv_tools',
        size: {
          width: 250,
          height: calculateHeight(4),
        },
        properties: {
          min_area: 1000,
          num_objects: 1,
          object_index: 1,
        },
        inputSettings: [
          {
            name: 'Image',
            type: 'image',
            property: 'image',
          },
          {
            name: 'OutputContourTool',
            property: 'outputcontourtool',
            type: 'string',
          },
        ],
        outputSettings: [
          { name: 'Image', type: 'image' },
          { name: 'OutputContourTool', type: 'string' },
          { name: 'Status', type: 'boolean' },
          { name: 'ExportData', type: 'boolean', defaultValue: true },
        ],
      },
      defaults,
    )
  }

  action() {
    return __awaiter(this, void 0, void 0, function* () {
      const {
        image,
        outputcontourtool,
        min_area,
        num_objects,
        object_index,
      } = this.properties
      let export_data = true
      if (
        !image ||
        !outputcontourtool ||
        outputcontourtool === '' ||
        isNaN(min_area) ||
        isNaN(num_objects) ||
        isNaN(object_index)
      ) {
        export_data = false
        return [null, null, false, export_data]
      }
      this.properties.status = false
      this.properties.outputfilter = ''
      try {
        const data = {
          min_area: min_area,
          num_objects: num_objects,
          object_index: object_index,
        }
        const base64_image = convert_mat_to_base64(image)
        const [output_image_base64, output_tool, status] = filter_output_tool(
          outputcontourtool,
          base64_image,
          data,
        )
        if (output_tool == null || output_image_base64 == null) {
          return [null, null, false, export_data]
        }
        this.properties.outputfilter = output_tool
        this.properties.status = status

        return new Promise((resolve) => {
          const canvas = document.createElement('canvas')
          const new_image = new Image()
          new_image.src = 'data:image/png;base64,' + output_image_base64
          new_image.onload = () => {
            canvas.width = new_image.width
            canvas.height = new_image.height
            const ctx = canvas.getContext('2d')
            ctx.drawImage(new_image, 0, 0)

            if (canvas.width === 0 || canvas.height === 0) {
              resolve([null, null, false, export_data])
              return
            }
            const output_image = cv.imread(canvas)
            resolve([output_image, output_tool, status, export_data])
          }

          new_image.onerror = () => {
            resolve([null, null, false, export_data])
          }
        })
      } catch (error) {
        console.log(error)
        return [null, null, false, export_data]
      }
    })
  }

  getInspectorConfig() {
    const nodeConfig = super.getInspectorConfig()
    return util.defaultsDeep(
      {
        groups: {
          outputcontourtool: { label: 'Input Filter', index: 5 },
        },
        inputs: {
          properties: {
            outputcontourtool: {
              type: 'text',
              label: 'OutputContourTool',
              group: 'outputcontourtool',
              attrs: { '.text': { disabled: !0 } },
            },
            min_area: {
              type: 'number',
              label: 'MinArea',
              group: 'Condition',
              defaultValue: 1000,
              attrs: { '.number': { min: 0 } },
            },
            num_objects: {
              type: 'number',
              label: 'NumberObjects',
              group: 'Condition',
              attrs: { '.number': { min: 0 } },
            },
            object_index: {
              type: 'number',
              label: 'ObjectIndex',
              group: 'Condition',
              attrs: { '.number': { min: 1 } },
            },
            outputfilter: {
              group: 'outputfilter',
              type: 'text',
              label: 'OutputContourTool',
              attrs: { '.text': { disabled: !0 } },
            },
            status: {
              group: 'status',
              type: 'toggle',
              label: 'Status',
              attrs: { '.toggle': { disabled: !0 } },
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
        'properties/outputcontourtool',
        'properties/min_area',
        'properties/num_objects',
        'properties/object_index',
      ])
  }
}
