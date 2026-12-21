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
export class Rotate extends Node {
  constructor(attributes, options) {
    super(attributes, options)

    this.on('change', (el, options) => {
      if (!options.inspector && !options.commandManager) return

      if (options.propertyPath === 'properties/load_angle') {
        App.processor.process(this.id)
      }
    })
  }

  defaults() {
    const defaults = super.defaults()
    return util.defaultsDeep(
      {
        type: 'processor.Rotate',
        name: 'Rotate',
        group: 'transform',
        size: {
          width: 120,
          height: calculateHeight(2),
        },
        inputSettings: [
          {
            name: 'Image',
            type: 'image',
            property: 'image',
          },
          {
            name: 'Angle',
            type: 'number',
            property: 'load_angle',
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
      const { image, load_angle } = this.properties
      if (!image || load_angle == null || isNaN(load_angle)) return [null]
      try {
        const center = new cv.Point(image.cols / 2, image.rows / 2)
        const rotMatrix = cv.getRotationMatrix2D(center, load_angle, 1.0)
        const result = new cv.Mat()
        const boundingRect = new cv.Size(image.cols, image.rows)
        cv.warpAffine(
          image,
          result,
          rotMatrix,
          boundingRect,
          cv.INTER_LINEAR,
          cv.BORDER_CONSTANT,
          new cv.Scalar(0, 0, 0),
        )
        rotMatrix.delete()

        let finalResult = result
        const numChannels = result.channels()
        if (numChannels !== 3) {
          finalResult = new cv.Mat()
          if (numChannels === 1) {
            cv.cvtColor(result, finalResult, cv.COLOR_GRAY2RGB)
          } else if (numChannels === 4) {
            cv.cvtColor(result, finalResult, cv.COLOR_BGRA2RGB)
          }
        }
        cv.cvtColor(finalResult, finalResult, cv.COLOR_RGB2BGRA)
        console.log(finalResult.channels())

        return [finalResult]
      } catch (error) {
        console.error('Rotation error:', error)
        return [null]
      }
    })
  }

  getInspectorConfig() {
    const nodeConfig = super.getInspectorConfig()
    return util.defaultsDeep(
      {
        groups: {
          angle: {
            label: 'Angle',
            index: 2,
          },
        },
        inputs: {
          properties: {
            load_angle: {
              type: 'number',
              label: 'Angle',
              group: 'angle',
            },
          },
        },
      },
      nodeConfig,
    )
  }

  getFileAttributes() {
    return super.getFileAttributes().concat(['properties/load_angle'])
  }
}
