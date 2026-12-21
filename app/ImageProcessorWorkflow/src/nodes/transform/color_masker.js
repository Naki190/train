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

export class ColorMasker extends Node {
  constructor(attributes, options) {
    super(attributes, options)

    this.on('change', (el, options) => {
      if (!options.inspector && !options.commandManager) return

      if (
        options.propertyPath === 'properties/load_lowerH' ||
        options.propertyPath === 'properties/load_lowerS' ||
        options.propertyPath === 'properties/load_lowerV' ||
        options.propertyPath === 'properties/load_upperH' ||
        options.propertyPath === 'properties/load_upperS' ||
        options.propertyPath === 'properties/load_upperV'
      ) {
        App.processor.process(this.id)
      }
    })
  }

  defaults() {
    const defaults = super.defaults()
    return util.defaultsDeep(
      {
        type: 'processor.ColorMasker',
        name: 'Color Masker',
        group: 'transform',
        properties: {
          load_lowerH: 0,
          load_lowerS: 0,
          load_lowerV: 0,
          load_upperH: 179,
          load_upperS: 255,
          load_upperV: 255
        },
        size: {
          width: 120,
          height: calculateHeight(7),
        },
        inputSettings: [
          {
            name: 'Image',
            type: 'image',
            property: 'image',
          },
          {
            name: 'Lower H',
            type: 'number',
            property: 'load_lowerH',
            min: 0,
            max: 179
          },
          {
            name: 'Lower S',
            type: 'number',
            property: 'load_lowerS',
            min: 0,
            max: 255
          },
          {
            name: 'Lower V',
            type: 'number',
            property: 'load_lowerV',
            min: 0,
            max: 255
          },
          {
            name: 'Upper H',
            type: 'number',
            property: 'load_upperH',
            min: 0,
            max: 179
          },
          {
            name: 'Upper S',
            type: 'number',
            property: 'load_upperS',
            min: 0,
            max: 255
          },
          {
            name: 'Upper V',
            type: 'number',
            property: 'load_upperV',
            min: 0,
            max: 255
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
        load_lowerH,
        load_lowerS,
        load_lowerV,
        load_upperH,
        load_upperS,
        load_upperV,
      } = this.properties
      if (
        !image ||
        load_lowerH == null ||
        isNaN(load_lowerH) ||
        load_lowerS == null ||
        isNaN(load_lowerS) ||
        load_lowerV == null ||
        isNaN(load_lowerV) ||
        load_upperH == null ||
        isNaN(load_upperH) ||
        load_upperS == null ||
        isNaN(load_upperS) ||
        load_upperV == null ||
        isNaN(load_upperV)
      )

        return [null]
      const load_lowerH_n = Number(load_lowerH)
      const load_lowerS_n = Number(load_lowerS)
      const load_lowerV_n = Number(load_lowerV)
      const load_upperH_n = Number(load_upperH)
      const load_upperS_n = Number(load_upperS)
      const load_upperV_n = Number(load_upperV)
      try {
        const hsv = new cv.Mat()
        if (image.type() !== cv.CV_8UC3) {
          cv.cvtColor(image, hsv, cv.COLOR_RGB2HSV)
        } else {
          cv.cvtColor(image, hsv, cv.COLOR_BGR2HSV)
        }
        

        const lowerBound = new cv.Mat(hsv.rows, hsv.cols, hsv.type(), [
          load_lowerH_n,
          load_lowerS_n,
          load_lowerV_n,
          0,
        ])
        const upperBound = new cv.Mat(hsv.rows, hsv.cols, hsv.type(), [
          load_upperH_n,
          load_upperS_n,
          load_upperV_n,
          0,
        ])
        const mask = new cv.Mat()
        cv.inRange(hsv, lowerBound, upperBound, mask)
        // convert to rgba
        cv.cvtColor(mask, mask, cv.COLOR_GRAY2RGBA)
        return [mask]
      } catch (error) {
        console.error('Color masking error:', error)
        return [null]
      }
    })
  }

  getInspectorConfig() {
    const nodeConfig = super.getInspectorConfig()
    return util.defaultsDeep(
      {
        groups: {
          hsv: {
            label: 'HSV Range',
            index: 2,
          },
        },
        inputs: {
          properties: {
            load_lowerH: {
              type: 'number',
              label: 'Lower H',
              group: 'hsv',
              min: 0,
              max: 179
            },
            load_lowerS: {
              type: 'number',
              label: 'Lower S',
              group: 'hsv',
              min: 0,
              max: 255
            },
            load_lowerV: {
              type: 'number',
              label: 'Lower V',
              group: 'hsv',
              min: 0,
              max: 255
            },
            load_upperH: {
              type: 'number',
              label: 'Upper H',
              group: 'hsv',
              min: 0,
              max: 179
            },
            load_upperS: {
              type: 'number',
              label: 'Upper S',
              group: 'hsv',
              min: 0,
              max: 255
            },
            load_upperV: {
              type: 'number',
              label: 'Upper V',
              group: 'hsv',
              min: 0,
              max: 255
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
        'properties/load_lowerH',
        'properties/load_lowerS',
        'properties/load_lowerV',
        'properties/load_upperH',
        'properties/load_upperS',
        'properties/load_upperV',
      ])
  }
}
