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

export class ApplyMask extends Node {
  constructor(attributes, options) {
    super(attributes, options)
  }

  defaults() {
    const defaults = super.defaults()
    return util.defaultsDeep(
      {
        type: 'processor.ApplyMask',
        name: 'Apply Mask',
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
            name: 'Mask',
            type: 'image',
            property: 'mask',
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
      const { image, mask } = this.properties

      if (!image || !mask) return [null]

      try {
        if (
          mask.channels() !== 1 ||
          mask.size().width !== image.size().width ||
          mask.size().height !== image.size().height
        ) {
          cv.resize(mask, mask, image.size(), 0, 0, cv.INTER_AREA)
        }

        const grayMask = new cv.Mat()
        if (mask.channels() > 1) {
          cv.cvtColor(mask, grayMask, cv.COLOR_RGBA2GRAY)
        } else {
          grayMask = mask.clone()
        }
        cv.threshold(grayMask, grayMask, 30, 255, cv.THRESH_BINARY_INV)
        const result = new cv.Mat()
        const blackbackground = new cv.Mat(image.rows, image.cols, image.type(), [0, 0, 0, 255])
        cv.bitwise_and(image, image, result, grayMask)
        cv.bitwise_not(grayMask, grayMask)
        cv.bitwise_and(blackbackground, blackbackground, blackbackground, grayMask)
        cv.add(result, blackbackground, result)
        blackbackground.delete()
        return [result]
      } catch (error) {
        console.error('Apply mask error:', error)
        return [null]
      }
    })
  }
}
