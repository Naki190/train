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

export class Threshold extends Node {
  constructor(attributes, options) {
    super(attributes, options)

    this.on('change', (el, options) => {
      if (!options.inspector && !options.commandManager) return

      if (
        options.propertyPath === 'properties/load_thresh_value' ||
        options.propertyPath === 'properties/load_max_value' ||
        options.propertyPath === 'properties/load_thresh_type'
      ) {
        App.processor.process(this.id)
      }
    })
  }

  defaults() {
    const defaults = super.defaults()
    return util.defaultsDeep(
      {
        type: 'processor.Threshold',
        name: 'Threshold',
        group: 'transform',
        properties: {
          load_thresh_value: 127,
          load_max_value: 255,
          load_thresh_type: cv.THRESH_BINARY,
        },
        size: {
          width: 120,
          height: calculateHeight(4),
        },
        inputSettings: [
          {
            name: 'Image',
            type: 'image',
            property: 'image',
          },
          {
            name: 'Threshold Value',
            type: 'number',
            property: 'load_thresh_value',
            defaultValue: 127,
          },
          {
            name: 'Max Value',
            type: 'number',
            property: 'load_max_value',
            defaultValue: 255,
          },
        ],
        outputSettings: [
          {
            name: 'Mask',
            type: 'image',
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
        load_thresh_value,
        load_max_value,
        load_thresh_type,
      } = this.properties

      if (
        !image ||
        Number.isNaN(load_thresh_value) ||
        Number.isNaN(load_max_value) ||
        !load_thresh_type ||
        load_thresh_type === ''
      )
        return [null]

      try {
        const gray = new cv.Mat()
        if (image.type() !== cv.CV_8UC1) {
          cv.cvtColor(image, gray, cv.COLOR_RGB2GRAY)
        } else {
          cv.cvtColor(image, gray, cv.COLOR_BGR2GRAY)
        }
        const load_thresh_value_num = Number(load_thresh_value)
        const load_max_value_num = Number(load_max_value)
        let threshType = load_thresh_type
        if (threshType === 'THRESH_BINARY') threshType = cv.THRESH_BINARY
        if (threshType === 'THRESH_BINARY_INV') threshType = cv.THRESH_BINARY_INV
        if (threshType === 'THRESH_TRUNC') threshType = cv.THRESH_TRUNC
        if (threshType === 'THRESH_TOZERO') threshType = cv.THRESH_TOZERO
        if (threshType === 'THRESH_TOZERO_INV') threshType = cv.THRESH_TOZERO_INV
        const result = new cv.Mat()
        cv.threshold(
          gray,
          result,
          load_thresh_value_num,
          load_max_value_num,
          threshType,
        )
        cv.cvtColor(result, result, cv.COLOR_GRAY2RGBA)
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
          threshold: {
            label: 'Threshold',
            index: 2,
          },
        },
        inputs: {
          properties: {
            load_thresh_value: {
              type: 'number',
              label: 'Threshold Value',
              group: 'threshold',
            },
            load_max_value: {
              type: 'number',
              label: 'Max Value',
              group: 'threshold',
            },
            load_thresh_type: {
              type: 'select-box',
              label: 'Threshold Type',
              group: 'threshold',
              options: [
                '',
                'THRESH_BINARY',
                'THRESH_BINARY_INV',
                'THRESH_TRUNC',
                'THRESH_TOZERO',
                'THRESH_TOZERO_INV',
              ],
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
        'properties/load_thresh_value',
        'properties/load_max_value',
        'properties/load_thresh_type',
      ])
  }
}
