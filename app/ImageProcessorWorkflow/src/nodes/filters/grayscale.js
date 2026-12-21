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
import * as cv from '@techstark/opencv-js'
import { Node, calculateHeight } from '../node'
import { App } from '../../app'

export class Grayscale extends Node {
  constructor(attributes, options) {
    super(attributes, options)

    this.on('change', (el, options) => {
      if (!options.inspector && !options.commandManager) return

      if (options.propertyPath === 'properties/keepAlpha') {
        App.processor.process(this.id)
      }
    })
  }

  defaults() {
    const defaults = super.defaults()
    return util.defaultsDeep(
      {
        type: 'processor.Grayscale',
        name: 'Greyscale',
        group: 'filters',
        properties: {},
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
      const { image } = this.properties

      if (!image) return [null]

      try {
        const result = new cv.Mat()
        const grayscale = new cv.Mat()
        cv.cvtColor(image, grayscale, cv.COLOR_RGB2GRAY)
        cv.cvtColor(grayscale, result, cv.COLOR_GRAY2BGRA)
        return [result]
      } catch (error) {
        return [null]
      }
    })
  }

  getInspectorConfig() {
    const nodeConfig = super.getInspectorConfig()
    return util.defaultsDeep(
      {
        groups: {
          grayscale: {
            label: 'Grayscale',
            index: 2,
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
