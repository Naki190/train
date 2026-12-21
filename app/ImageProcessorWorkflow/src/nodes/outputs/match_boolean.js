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
export class MatchBoolean extends Node {
  constructor(attributes, options) {
    super(attributes, options)

    this.on('change', (el, options) => {
      if (!options.inspector && !options.commandManager) return

      if (options.propertyPath === 'properties/status1' || options.propertyPath === 'properties/status2') {
        App.processor.process(this.id)
      }
    })
  }

  defaults() {
    const defaults = super.defaults()
    return util.defaultsDeep(
      {
        type: 'processor.MatchBoolean',
        name: 'Match Boolean',
        group: 'outputs',
        size: {
          width: 120,
          height: calculateHeight(2),
        },
        inputSettings: [
          {
            name: 'Status1',
            type: 'boolean',
            property: 'status1',
          },
          {
            name: 'Status2',
            type: 'boolean',
            property: 'status2',
          },
        ],
        outputSettings: [
          {
            name: 'Status',
            type: 'boolean',
          },
        ],
      },
      defaults,
    )
  }

  action() {
    return __awaiter(this, void 0, void 0, function* () {
      const { status1, status2 } = this.properties
      this.properties.status = false
      if (!status1 || !status2) {
        return [false]
      }
      try {
        if (status1 === status2) {
          this.properties.status = true
        }
        return [this.properties.status]
      } catch (error) {
        console.error('error', error)
        return [false]
      }
    })
  }

  getInspectorConfig() {
    const nodeConfig = super.getInspectorConfig()
    return util.defaultsDeep(
      {
        groups: {
          matchboolean: { label: 'MatchBoolean', index: 5 },
        },
        inputs: {
          properties: {
            status1: {
              type: 'toggle',
              label: 'Status1',
              group: 'MatchBoolean',
            },
            status2: {
              type: 'toggle',
              label: 'Status2',
              group: 'MatchBoolean',
            },
            status: {
              type: 'toggle',
              label: 'Status',
              group: 'Output',
              attrs: {
                '.toggle': {
                  disabled: !0,
                },
              },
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
      .concat(['properties/status1', 'properties/status2'])
  }
}
