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
import { Node, calculateHeight, NodeView } from '../node'
import * as cv from '@techstark/opencv-js'
import { App } from '../../app'
import {
  load_dataset_names_sync,
  get_image_from_dataset_name,
} from '../../functions'
export class LoadDatasetView extends NodeView {
  constructor() {
    super(...arguments)
    this.imageMode = 'small'
  }

  renderMarkup() {
    super.renderMarkup()

    this.model.set('canvas', this.findNode('canvas'))
    return this
  }

  events() {
    return Object.assign(Object.assign({}, super.events()), {
      'dblclick image': (evt) => {
        this.onImageDblClick(evt)
      },
      'click image': (evt) => {
        if (evt.ctrlKey) {
          this.onImageDblClick(evt)
        }
      },
    })
  }

  onImageDblClick(_evt) {
    if (this.imageMode === 'small') {
      this.model.attr('foreignObject/width', 300)

      this.model.attr('image/width', 200)
      this.model.attr('image/height', 200)
      this.model.attr('image/x', 100)
      this.model.size(350, 235)
      this.imageMode = 'large'
    } else {
      this.model.attr('foreignObject/width', 300)
      this.model.attr('image/width', 80)
      this.model.attr('image/height', 40)
      this.model.attr('image/x', 100)
      this.model.size(230, 85)
      this.imageMode = 'small'
    }
  }
}
export class LoadDataset extends Node {
  preinitialize() {
    super.preinitialize()
    const markup1 = util.svg/* xml */ `
            <foreignObject @selector="foreignObject">
                <div @selector="content" xmlns="http://www.w3.org/1999/xhtml">
                    <input 
                        type="button" 
                        value="Random" 
                        onclick="window.load_image_event()" 
                        style="background-color: #4CAF50; width: 30%; color: white; padding: 10px 10px; border: none; border-radius: 4px; cursor: pointer; font-size: 13px;" 
                    />                
                </div>
            </foreignObject> 
        `

    const markup2 = util.svg/* xml */ `
            <image @selector="image" />
        `
    this.markup = this.markup.concat(markup1, markup2)
    window.load_image_event = () => {
      App.processor.process(this.id)
    }
  }

  constructor(attributes, options) {
    super(attributes, options)

    this.on('change', (el, options) => {
      if (!options.inspector && !options.commandManager) return
      if (options.propertyPath === 'properties/load_datasetid') {
        App.processor.process(this.id)
      }
    })
  }

  defaults() {
    const defaults = super.defaults()
    return util.defaultsDeep(
      {
        type: 'processor.LoadDataset',
        name: 'Load Dataset',
        group: 'basic',
        size: {
          width: 230,
          height: calculateHeight(2),
        },
        type: 'processor.LoadDataset',
        properties: {},
        inputSettings: [],
        outputSettings: [{ name: 'Image', type: 'image' }],
        attrs: {
          foreignObject: {
            width: '300',
            height: 'calc(h-32)',
            x: 5,
            y: 34,
          },
          image: {
            width: 80,
            height: 40,
            x: 100,
            y: 33,
            href: 'workflow_assets/defaultImage.png',
            preserveAspectRatio: 'xMidYMid',
          },
        },
      },
      defaults,
    )
  }

  action() {
    return __awaiter(this, void 0, void 0, function* () {
      const { load_datasetid } = this.properties
      if (!load_datasetid) return [null]
      try {
        if (load_datasetid === '') {
          return [null]
        }
        const b64_image = get_image_from_dataset_name(load_datasetid)
        return new Promise((resolve) => {
          const canvas = document.createElement('canvas')
          const new_image = new Image()
          new_image.src = 'data:image/png;base64,' + b64_image
          this.attr('image/href', 'data:image/png;base64,' + b64_image)
          new_image.onload = () => {
            canvas.width = new_image.width
            canvas.height = new_image.height

            const ctx = canvas.getContext('2d')
            ctx.drawImage(new_image, 0, 0)

            if (canvas.width === 0 || canvas.height === 0) {
              resolve([null])
              return
            }
            const output_image = cv.imread(canvas)
            resolve([output_image])
          }

          new_image.onerror = () => {
            resolve([null])
          }
        })
      } catch (error) {
        return [null]
      }
    })
  }

  getInspectorConfig() {
    const nodeConfig = super.getInspectorConfig()
    const datasetids = load_dataset_names_sync()
    return util.defaultsDeep(
      {
        groups: {
          datasetid: { label: 'DatasetID', index: 5 },
        },
        inputs: {
          properties: {
            load_datasetid: {
              type: 'select-box',
              label: 'DatasetID',
              width: '204',
              options: datasetids.map((datasetid) => ({
                content: datasetid,
              })),
              group: 'datasetid',
            },
          },
        },
      },
      nodeConfig,
    )
  }

  getFileAttributes() {
    return super.getFileAttributes().concat(['properties/load_datasetid'])
  }
}
