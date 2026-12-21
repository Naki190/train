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
import { ui, util } from '@joint/plus'
import * as cv from '@techstark/opencv-js'
import { draw_result_sync, convert_mat_to_base64 } from '../../functions'
export class AIDisplayView extends NodeView {
  initialize() {
    super.initialize()
    if (this.model.get('imageMode') === 'large') {
      this.model.attr('image/width', 250)
      this.model.attr('image/height', 300)
      this.model.size(340, 330)
    }
  }

  events() {
    return Object.assign(Object.assign({}, super.events()), {
      'click image': (evt) => {
        if (evt.ctrlKey) {
          this.onImageDblClick(evt)
        }
      },
      'dblclick image': (evt) => {
        this.onImageDblClick(evt)
      },
    })
  }

  onImageDblClick(_evt) {
    if (this.model.get('imageMode') === 'small') {
      this.model.attr('image/width', 250)
      this.model.attr('image/height', 300)
      this.model.size(340, 330)
      this.model.set('imageMode', 'large')
    } else {
      this.model.attr('image/width', 40)
      this.model.attr('image/height', 40)
      this.model.size(125, 85)
      this.model.set('imageMode', 'small')
    }
  }
}
export class AIDisplay extends Node {
  preinitialize() {
    super.preinitialize()
    this.canvas = document.createElement('canvas')

    const markup = util.svg/* xml */ `
            <image @selector="image" />
        `
    this.markup = this.markup.concat(markup)
  }
  constructor(attributes, options) {
    super(attributes, options)

    this.on('change', (el, options) => {
      if (!options.inspector && !options.commandManager) return
      if (options.propertyPath === 'properties/outputtool') {
        App.processor.process(this.id)
      }
    })
  }

  defaults() {
    const defaults = super.defaults()
    return util.defaultsDeep(
      {
        type: 'processor.AIDisplay',
        name: 'AIDisplay',
        inputSettings: [
          {
            name: 'Image',
            type: 'image',
            property: 'image',
          },
          {
            name: 'OutputTool',
            type: 'string',
            property: 'outputtool',
          },
        ],
        size: {
          width: 125,
          height: 85,
        },
        attrs: {
          image: {
            cursor: 'pointer',
            width: 40,
            height: 40,
            x: 80,
            y: 29,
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
      const { image, outputtool } = this.properties
      if (
        image &&
        outputtool &&
        outputtool !== '' &&
        image instanceof cv.Mat
      ) {
        const base64_image = convert_mat_to_base64(image)
        const result_image_base64 = draw_result_sync(base64_image, outputtool)
        this.attr('image/href', 'data:image/png;base64,' + result_image_base64)
      } else {
        this.attr('image/href', 'workflow_assets/defaultImage.png')
      }
      return []
    })
  }

  getContextToolbarItems() {
    const nodeItems = super.getContextToolbarItems()
    return nodeItems.concat([
      {
        action: 'exportImage',
        content: 'Export Image',
        attrs: {
          group: 'node-tools',
        },
      },
    ])
  }

  setContextToolbarEvents(contextToolbar) {
    contextToolbar.on('action:exportImage', () => {
      contextToolbar.remove()

      new ui.Lightbox({
        image: this.attr('image/href'),
        downloadable: true,
        fileName: `${this.get('name')}.png`,
      }).open()
    })
  }

  getInspectorConfig() {
    const nodeConfig = super.getInspectorConfig()
    return util.defaultsDeep(nodeConfig, {
      inputs: {
        properties: {
          outputtool: {
            type: 'text',
            label: 'Output Tool',
            width: '204',
            attrs: {
              '.text': {
                disabled: !0,
              },
            },
          },
        },
      },
      nodeConfig,
    })
  }

  getFileAttributes() {
    return super
      .getFileAttributes()
      .concat(['imageMode', 'properties/outputtool'])
  }
}
