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
import { Node, NodeView } from '../node'
import { util } from '@joint/plus'

export class NumberSliderView extends NodeView {
  events() {
    return Object.assign(Object.assign({}, super.events()), {
      'input input[type="range"]': (evt) => {
        this.onInputChange(evt)
      },
      'change input[type="range"]': (evt) => {
        this.onInputChange(evt)
      },
      'input input[type="number"]': (evt) => {
        this.onInputChange(evt) 
      },
      'change input[type="number"]': (evt) => {
        this.onInputChange(evt)
      }
    })
  }

  onInputChange(evt) {
    const value = evt.target.value
    const id = evt.target.dataset.id
    this.model.attr(`range-input-${id}/props/value`, value, { input: true })
    this.model.attr(`number-input-${id}/props/value`, value, { input: true })
    
    const rangeInput = this.el.querySelector(`input[type="range"][data-id="${id}"]`)
    const numberInput = this.el.querySelector(`input[type="number"][data-id="${id}"]`) 
    rangeInput.value = value
    numberInput.value = value
  }
}

export class NumberSlider extends Node {
  initialize(attributes, options) {
    super.initialize(attributes, options)

    ;[1,2,3].forEach(id => {
      if (this.attr(`range-input-${id}/props/value`) != null) {
        this.updateCurrentData()
      }
    })

    this.on('change:attrs', (_input, _attrs, options) => {
      if (options.propertyPath?.startsWith('attrs/range-input-') || 
          options.propertyPath?.startsWith('attrs/number-input-')) {
        this.updateCurrentData()
      }
    })
  }

  preinitialize() {
    super.preinitialize()
    const markup = util.svg/* xml */ `
            <foreignObject @selector="foreignObject">
                <div @selector="content" xmlns="http://www.w3.org/1999/xhtml" style="display: flex; flex-direction: column; gap: 8px;">
                    <div style="display: flex; align-items: center; gap: 8px;">
                        <input type="range" min="-100" max="300" @selector="range-input-1" data-id="1" style="width: 70%;"/>
                        <input type="number" min="-100" max="300" @selector="number-input-1" data-id="1" style="width: 19%; padding: 2px;"/>
                    </div>
                    <div style="display: flex; align-items: center; gap: 8px;">
                        <input type="range" min="-100" max="300" @selector="range-input-2" data-id="2" style="width: 70%;"/>
                        <input type="number" min="-100" max="300" @selector="number-input-2" data-id="2" style="width: 19%; padding: 2px;"/>
                    </div>
                    <div style="display: flex; align-items: center; gap: 8px;">
                        <input type="range" min="-100" max="300" @selector="range-input-3" data-id="3" style="width: 70%;"/>
                        <input type="number" min="-100" max="300" @selector="number-input-3" data-id="3" style="width: 19%; padding: 2px;"/>
                    </div>
                </div>
            </foreignObject>
        `

    this.markup = this.markup.concat(markup)
  }

  defaults() {
    const defaults = super.defaults()
    return util.defaultsDeep(
      {
        size: {
          width: 300,
          height: 120
        },
        type: 'processor.NumberSlider',
        name: 'Slider',
        group: 'inputs',
        outputSettings: [
          {
            name: 'Number 1',
            type: 'number',
            defaultValue: 0
          },
          {
            name: 'Number 2', 
            type: 'number',
            defaultValue: 0
          },
          {
            name: 'Number 3',
            type: 'number', 
            defaultValue: 0
          }
        ],
        attrs: {
          foreignObject: {
            width: 'calc(w-80)',
            height: 'calc(h-32)',
            x: 15,
            y: 29,
          },
          'number-input-1': {
            props: {
              type: 'number',
              value: 0
            }
          },
          'number-input-2': {
            props: {
              type: 'number',
              value: 0
            }
          },
          'number-input-3': {
            props: {
              type: 'number',
              value: 0
            }
          }
        },
      },
      defaults,
    )
  }

  action(_inputs = []) {
    return __awaiter(this, void 0, void 0, function* () {
      return []
    })
  }

  getCurrentData() {
    return [
      Number(this.attr('range-input-1/props/value')),
      Number(this.attr('range-input-2/props/value')), 
      Number(this.attr('range-input-3/props/value'))
    ]
  }

  getFileAttributes() {
    return super.getFileAttributes().concat([
      'range-input-1/props/value',
      'range-input-2/props/value', 
      'range-input-3/props/value',
      'attrs/number-input-1/props/value',
      'attrs/number-input-2/props/value',
      'attrs/number-input-3/props/value'
    ])
  }
}
