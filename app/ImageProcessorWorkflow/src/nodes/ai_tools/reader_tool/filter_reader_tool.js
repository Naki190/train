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
import { convert_mat_to_base64, filter_output_tool } from '../../../functions'

export class FilterReaderTool extends Node {
  preinitialize() {
    super.preinitialize()
  }

  constructor(attributes, options) {
    super(attributes, options)
    this.on('change', (el, options) => {
      if (!options.inspector && !options.commandManager) return
      if (
        options.propertyPath === 'properties/readertooloutput' ||
        options.propertyPath === 'properties/text_threshold' ||
        options.propertyPath === 'properties/text_index' ||
        options.propertyPath === 'properties/char_threshold' ||
        options.propertyPath === 'properties/textmatching'
      ) {
        App.processor.process(this.id)
      }
    })
  }

  defaults() {
    const defaults = super.defaults()
    return util.defaultsDeep(
      {
        type: 'processor.FilterReaderTool',
        name: 'Filter Reader Tool',
        group: 'reader_tools',
        properties: {
          text_threshold: 50,
          char_threshold: 50,
        },
        size: {
          width: 250,
          height: calculateHeight(4),
        },
        inputSettings: [
          {
            name: 'Image',
            type: 'image',
            property: 'image',
          },
          {
            name: 'ReaderToolOutput',
            property: 'readertooloutput',
            type: 'string',
          },
          {
            name: 'TextMatching',
            property: 'textmatching',
            type: 'string',
            defaultValue: '',
          },
        ],
        outputSettings: [
          { name: 'Image', type: 'image' },
          { name: 'ReaderToolOutput', type: 'string' },
          { name: 'Text', type: 'string' },
          { name: 'Status', type: 'boolean' },
        ],
      },
      defaults,
    )
  }

  action() {
    return __awaiter(this, void 0, void 0, function* () {
      const {
        image,
        readertooloutput,
        text_index,
        char_threshold,
        text_threshold,
        textmatching,
      } = this.properties
      this.properties.outputfilter = ''
      this.properties.status = false
      if (
        !image ||
        !readertooloutput ||
        readertooloutput === '' ||
        !text_index ||
        text_index === '' ||
        !char_threshold ||
        char_threshold === '' ||
        !text_threshold ||
        text_threshold === ''
      ) {
        return [null, null, null]
      }
      try {
        let text_matching = null
        if (textmatching && textmatching !== '') {
          text_matching = textmatching
        }
        const data = {
          text_threshold: parseInt(text_threshold),
          text_index: parseInt(text_index),
          char_threshold: parseInt(char_threshold),
          textmatching: text_matching,
        }
        this.properties.outputfilter = ''
        this.properties.status = false
        this.properties.text = ''
        const base64_image = convert_mat_to_base64(image)
        if (base64_image == null) {
          return [null, null, null, null]
        }
        const [output_image_base64, output_tool, status] = filter_output_tool(
          readertooloutput,
          base64_image,
          data,
        )
        if (output_image_base64 == '' || !status || output_tool == null) {
          return [null, null, null, null]
        }
        const match = output_tool.match(/'text':\s*'([^']+)'/)
        const text = match ? match[1] : ''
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
              resolve([null, null, null, null])
              return
            }

            const output_image = cv.imread(canvas)
            this.properties.outputfilter = output_tool
            this.properties.status = true
            this.properties.text = text
            resolve([output_image, output_tool, text, true])
          }

          new_image.onerror = () => {
            resolve([null, null, null, null])
          }
        })
      } catch (error) {
        console.log('error', error)
        return [null, null, null, null]
      }
    })
  }

  getInspectorConfig() {
    const nodeConfig = super.getInspectorConfig()
    return util.defaultsDeep(
      {
        groups: {
          readertooloutput: { label: 'Input Filter', index: 5 },
        },
        inputs: {
          properties: {
            readertooloutput: {
              type: 'text',
              label: 'ReaderToolOutput',
              group: 'readertooloutput',
              attrs: { '.text': { disabled: !0 } },
            },
            text_threshold: {
              type: 'number',
              label: 'Text Threshold',
              group: 'Condition',
            },
            text_index: {
              type: 'number',
              label: 'Text Index',
              group: 'Condition',
            },
            char_threshold: {
              type: 'number',
              label: 'Char Threshold',
              group: 'Condition',
            },
            textmatching: {
              type: 'text',
              label: 'Text Matching',
              group: 'Condition',
              defaultValue: '',
            },
            outputfilter: {
              group: 'outputfilter',
              type: 'text',
              label: 'ReaderToolOutput',
              attrs: { '.text': { disabled: !0 } },
            },
            text: {
              group: 'text',
              type: 'text',
              label: 'Text',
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
        'properties/readertooloutput',
        'properties/text_threshold',
        'properties/text_index',
        'properties/char_threshold',
        'properties/textmatching',
      ])
  }
}
