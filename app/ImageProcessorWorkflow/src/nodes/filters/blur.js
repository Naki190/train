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

export class Blur extends Node {
  constructor(attributes, options) {
    super(attributes, options)

    this.on('change', (el, options) => {
      if (!options.inspector && !options.commandManager) return

      if (
        options.propertyPath === 'properties/load_blur_type' ||
        options.propertyPath === 'properties/load_kernel_size'
      ) {
        App.processor.process(this.id)
      }
    })
  }

  defaults() {
    const defaults = super.defaults()
    return util.defaultsDeep(
      {
        type: 'processor.Blur',
        name: 'Blur',
        group: 'filters',
        properties: {
          blurType: 'Blur',
          kernelSize: 3,
        },
        size: {
          width: 120,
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
      const { image, load_blur_type, load_kernel_size } = this.properties
      if (
        !image ||
        load_blur_type == null ||
        load_kernel_size == null ||
        isNaN(load_kernel_size) ||
        load_kernel_size == '' ||
        load_blur_type == ''
      )
        return [null]

      try {
        const result = new cv.Mat()
        const ksize = new cv.Size(
          parseInt(load_kernel_size),
          parseInt(load_kernel_size),
        )
        if (load_kernel_size % 2 === 0) {
          ksize.width += 1
          ksize.height += 1
        }
        switch (load_blur_type) {
          case 'Blur':
            cv.blur(image, result, ksize)
            break
          case 'GaussianBlur':
            cv.GaussianBlur(image, result, ksize, 0)
            break
          case 'MedianBlur':
            cv.medianBlur(image, result, parseInt(load_kernel_size))
            break
          default:
            cv.blur(image, result, ksize)
        }
        console.log('Blur result:', result)

        return [result]
      } catch (error) {
        console.error('Blur error:', error)
        return [null]
      }
    })
  }

  getInspectorConfig() {
    const nodeConfig = super.getInspectorConfig()
    return util.defaultsDeep(
      {
        groups: {
          blur: {
            label: 'Blur',
            index: 2,
          },
        },
        inputs: {
          properties: {
            load_blur_type: {
              type: 'select-box',
              label: 'Blur Type',
              width: '204',
              options: [
                { content: '' },
                { content: 'Blur' },
                { content: 'GaussianBlur' },
                { content: 'MedianBlur' },
              ],
              group: 'blur',
            },
            load_kernel_size: {
              type: 'select-box',
              label: 'Kernel Size',
              width: '204',
              options: [
                { content: '' },
                { content: '1' },
                { content: '3' },
                { content: '5' },
                { content: '7' },
                { content: '9' },
                { content: '11' },
                { content: '13' },
              ],
              group: 'blur',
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
      .concat(['properties/load_blur_type', 'properties/load_kernel_size'])
  }
}
