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
import { App } from '../../app'
export class FinalBoolean extends Node {
  constructor(attributes, options) {
    super(attributes, options)

    this.on('change', (el, options) => {
      if (!options.inspector && !options.commandManager) return

      if (options.propertyPath === 'properties/status') {
        App.processor.process(this.id)
      }
    })
  }

  defaults() {
    const defaults = super.defaults()
    return util.defaultsDeep(
      {
        type: 'processor.FinalBoolean',
        name: 'Final Boolean',
        group: 'outputs',
        size: {
          width: 120,
          height: calculateHeight(1),
        },
        properties: {
          status: false
        },
        inputSettings: [
          {
            name: 'Status',
            type: 'boolean',
            property: 'status',
          }
        ],
        outputSettings: [
        //   {
        //     name: 'Status',
        //     type: 'boolean',
        //   },
        ],
      },
      defaults,
    )
  }

  action() {
    return __awaiter(this, void 0, void 0, function* () {
      const { status } = this.properties
      return [status]
    })
  }

  getInspectorConfig() {
    const nodeConfig = super.getInspectorConfig()
    return util.defaultsDeep(
      {
        groups: {
          finalboolean: { label: 'FinalBoolean', index: 5 },
        },
        inputs: {
          properties: {
            status: {
              type: 'toggle',
              label: 'Status',
              group: 'FinalBoolean',
              attrs: {
                '.toggle': {
                  disabled: !0,
                },
              },
            }
          },
        },
      },
      nodeConfig,
    )
  }

  getFileAttributes() {
    return super
      .getFileAttributes()
      .concat(['properties/status'])
  }
}
