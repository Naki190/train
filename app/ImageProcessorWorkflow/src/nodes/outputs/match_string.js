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
export class MatchString extends Node {
  constructor(attributes, options) {
    super(attributes, options)

    this.on('change', (el, options) => {
      if (!options.inspector && !options.commandManager) return

      if (
        options.propertyPath === 'properties/text1' ||
        options.propertyPath === 'properties/text2'
      ) {
        App.processor.process(this.id)
      }
    })
  }

  defaults() {
    const defaults = super.defaults()
    return util.defaultsDeep(
      {
        type: 'processor.MatchString',
        name: 'Match String',
        group: 'outputs',
        size: {
          width: 120,
          height: calculateHeight(2),
        },
        inputSettings: [
          {
            name: 'Text1',
            type: 'string',
            property: 'text1',
          },
          {
            name: 'Text2',
            type: 'string',
            property: 'text2',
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
      const { text1, text2 } = this.properties
      this.properties.status = false
      if (!text1 || !text2 || text1 === '' || text2 === '') {
        return [false]
      }
      try {
        if (text1 === text2) {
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
          matchstring: { label: 'MatchString', index: 5 },
        },
        inputs: {
          properties: {
            text1: {
              type: 'text',
              label: 'Text1',
              group: 'MatchString',
            },
            text2: {
              type: 'text',
              label: 'Text2',
              group: 'MatchString',
            },
            status: {
              type: 'toggle',
              label: 'Status',
              group: 'MatchString',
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
      .concat(['properties/text1', 'properties/text2'])
  }
}
