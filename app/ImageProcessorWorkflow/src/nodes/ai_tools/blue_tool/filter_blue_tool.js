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

export class FilterBlueTool extends Node {
  toolid = null
  preinitialize() {
    super.preinitialize()
  }

  constructor(attributes, options) {
    super(attributes, options)
    this.on('change', (el, options) => {
      if (
        options.propertyPath === 'properties/bluetooloutput' ||
        options.propertyPath === 'properties/threshold' ||
        options.propertyPath === 'properties/classname' ||
        options.propertyPath === 'properties/bluetoolid' ||
        options.propertyPath === 'properties/num_objects' ||
        options.propertyPath === 'properties/object_index' ||
        options.propertyPath === 'properties/padding'
      ) {
        if (options.propertyValue || options.propertyValue === 0) {
          if (options.propertyPath === 'properties/bluetoolid') {
            this.toolid = options.propertyValue
          }
          App.processor.process(this.id)
        }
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
        type: 'processor.FilterBlueTool',
        name: 'Filter Blue Tool',
        group: 'blue_tools',
        size: {
          width: 200,
          height: calculateHeight(4),
        },
        properties: {
          threshold: 50,
          num_objects: 1,
          object_index: 1,
          padding: 0,
        },
        inputSettings: [
          {
            name: 'Image',
            type: 'image',
            property: 'image',
          },
          {
            name: 'BlueToolOutput',
            property: 'bluetooloutput',
            type: 'string',
          },
          {
            name: 'BlueToolID',
            property: 'bluetoolid',
            type: 'string',
          },
        ],
        outputSettings: [
          { name: 'Image', type: 'image' },
          { name: 'BlueToolOutput', type: 'string' },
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
        bluetooloutput,
        threshold,
        classname,
        num_objects,
        object_index,
        bluetoolid,
        padding,
      } = this.properties
      this.properties.outputfilter = ''
      this.properties.status = false
      let export_data = true
      if (
        !bluetooloutput ||
        bluetooloutput === '' ||
        !classname ||
        classname === '' ||
        threshold == null ||
        isNaN(threshold) ||
        padding == null ||
        isNaN(padding) ||
        bluetoolid == null ||
        bluetoolid === ''
      ) {
        export_data = false
      }
      if (
        !image ||
        !bluetooloutput ||
        bluetooloutput === '' ||
        !classname ||
        classname === '' ||
        threshold == null ||
        isNaN(threshold) ||
        num_objects == null ||
        isNaN(num_objects) ||
        padding == null ||
        isNaN(padding) ||
        object_index == null ||
        isNaN(object_index)
      ) {
        return [null, null, null, export_data]
      }

      try {
        const data = {
          threshold: parseInt(threshold),
          class_name: classname,
          num_objects: parseInt(num_objects),
          object_index: parseInt(object_index),
          padding: parseInt(padding),
        }
        this.properties.outputfilter = ''
        this.properties.status = false

        const base64_image = convert_mat_to_base64(image)
        if (base64_image == null) {
          return [null, null, null, export_data]
        }
        const [output_image_base64, output_tool, status] = filter_output_tool(
          bluetooloutput,
          base64_image,
          data,
        )
        if (output_image_base64 == '' || !status || output_tool == null) {
          return [null, null, null, export_data]
        }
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
              resolve([null, null, null, export_data])
              return
            }

            const output_image = cv.imread(canvas)
            this.properties.outputfilter = output_tool
            this.properties.status = true
            resolve([output_image, output_tool, true, export_data])
          }

          new_image.onerror = () => {
            resolve([null, null, null, export_data])
          }
        })
      } catch (error) {
        console.log('error', error)
        return [null, null, null, export_data]
      }
    })
  }

  getInspectorConfig() {
    const nodeConfig = super.getInspectorConfig()
    const toolid = this.toolid
    let class_names = []
    if (toolid) {
      class_names = get_class_names_from_tool(toolid)
    }
    return util.defaultsDeep(
      {
        groups: {
          bluetooloutput: { label: 'Input Filter', index: 5 },
        },
        inputs: {
          properties: {
            bluetooloutput: {
              type: 'text',
              label: 'BlueToolOutput',
              group: 'bluetooloutput',
              attrs: { '.text': { disabled: !0 } },
            },
            padding: {
              type: 'number',
              label: 'Padding',
              group: 'Condition',
              attrs: { '.number': { min: 0 } },
            },
            threshold: {
              type: 'number',
              label: 'Threshold',
              group: 'Condition',
              attrs: {
                '.number': {
                  min: 0,
                  max: 100,
                },
              },
            },
            classname: {
              type: 'select-box',
              label: 'ClassName',
              width: '204',
              options: class_names.map((class_name) => ({
                content: class_name,
              })),
              group: 'Conditions',
            },
            num_objects: {
              type: 'number',
              label: 'NumberObjects',
              group: 'Conditions',
              attrs: { '.number': { min: 0 } },
            },
            object_index: {
              type: 'number',
              label: 'ObjectIndex',
              group: 'Conditions',
              attrs: { '.number': { min: 1 } },
            },
            outputfilter: {
              group: 'outputfilter',
              type: 'text',
              label: 'BlueToolOutput',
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
        'properties/bluetooloutput',
        'properties/threshold',
        'properties/classname',
        'properties/bluetoolid',
        'properties/num_objects',
        'properties/object_index',
        'properties/padding',
      ])
  }
}
