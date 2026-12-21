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

export class ExportImage extends Node {
  preinitialize() {
    super.preinitialize()
  }
  constructor(attributes, options) {
    super(attributes, options)
  }

  defaults() {
    const defaults = super.defaults()
    return util.defaultsDeep(
      {
        type: 'processor.ExportImage',
        name: 'Export Image',
        group: 'basic',
        size: {
          width: 130,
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
            name: 'ExportData',
            type: 'boolean',
            property: 'export_data',
            default: false,
          },
        ],
      },
      defaults,
    )
  }

  action() {
    return __awaiter(this, void 0, void 0, function* () {
      const { image } = this.properties
      if (!image) {
        return [false]
      }
      return [true]
    })
  }

  getInspectorConfig() {
    const nodeConfig = super.getInspectorConfig()
    return nodeConfig
  }

  getFileAttributes() {
    return super.getFileAttributes()
  }
}
