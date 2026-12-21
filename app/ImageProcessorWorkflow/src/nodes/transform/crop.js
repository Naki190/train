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
import { Node, NodeView, calculateHeight } from '../node'
import * as cv from '@techstark/opencv-js'
import { App } from '../../app'
import { convert_mat_to_base64 } from '../../functions'

export class CropView extends NodeView {
  initialize() {
    super.initialize()
    this.canvas = document.createElement('canvas')
    this.ctx = this.canvas.getContext('2d')
    this.isDrawing = false
    this.startX = 0
    this.startY = 0
    this.currentX = 0
    this.currentY = 0

    const markup = util.svg`
            <image @selector="image" />
            <rect @selector="cropRect" />
        `
    this.model.markup = this.model.markup.concat(markup)

    this.model.attr({
      image: {
        cursor: 'crosshair',
        width: 150,
        height: 100,
        x: 35,
        y: 40,
        href: 'workflow_assets/defaultImage.png',
        preserveAspectRatio: 'xMidYMid',
      },
      cropRect: {
        fill: 'rgba(0, 255, 0, 0.2)',
        stroke: '#00ff00',
        'stroke-width': 2,
        visibility: 'hidden',
      },
    })

    this.model.size(220, 180)

    this.listenTo(this.model, 'change:image', this.onImageChange.bind(this))
  }

  events() {
    return {
      'mousedown image': 'onMouseDown',
      mousemove: 'onMouseMove',
      mouseup: 'onMouseUp',
      'click image': 'onClick',
    }
  }

  onClick(evt) {
    const { image, load_x, load_y, load_width, load_height } = this.model.get(
      'properties',
    )
    if (!image) {
      console.warn('No input image to crop.')
      return
    }

    if (!this.isDrawing) {
      const dialog = document.createElement('div')
      dialog.style.position = 'fixed'
      dialog.style.top = '50%'
      dialog.style.left = '50%'
      dialog.style.transform = 'translate(-50%, -50%)'
      dialog.style.backgroundColor = 'white'
      dialog.style.padding = '20px'
      dialog.style.border = '1px solid black'
      dialog.style.zIndex = '1000'

      const canvas = document.createElement('canvas')
      canvas.width = 600
      canvas.height = 450
      const ctx = canvas.getContext('2d')
      const base64_image = convert_mat_to_base64(image)
      const img = new Image()
      img.src = 'data:image/png;base64,' + base64_image

      img.onload = () => {
        const scale = Math.min(
          canvas.width / img.width,
          canvas.height / img.height,
        )
        const scaledWidth = img.width * scale
        const scaledHeight = img.height * scale
        const imgX = (canvas.width - scaledWidth) / 2
        const imgY = (canvas.height - scaledHeight) / 2

        ctx.drawImage(img, imgX, imgY, scaledWidth, scaledHeight)
      }

      let startX,
        startY,
        isDrawing = false
      let originalImgX, originalImgY, originalWidth, originalHeight

      canvas.onmousedown = (e) => {
        const rect = canvas.getBoundingClientRect()
        startX = e.clientX - rect.left
        startY = e.clientY - rect.top
        isDrawing = true
      }

      canvas.onmousemove = (e) => {
        if (!isDrawing) return
        const rect = canvas.getBoundingClientRect()
        const currentX = e.clientX - rect.left
        const currentY = e.clientY - rect.top
        const width = currentX - startX
        const height = currentY - startY

        ctx.clearRect(0, 0, canvas.width, canvas.height)
        const scale = Math.min(
          canvas.width / img.width,
          canvas.height / img.height,
        )
        const scaledWidth = img.width * scale
        const scaledHeight = img.height * scale
        const imgX = (canvas.width - scaledWidth) / 2
        const imgY = (canvas.height - scaledHeight) / 2

        ctx.drawImage(img, imgX, imgY, scaledWidth, scaledHeight)
        ctx.strokeStyle = '#00ff00'
        ctx.lineWidth = 2
        ctx.strokeRect(startX, startY, width, height)

        // Store original image coordinates and dimensions
        originalImgX = (startX - imgX) / scale
        originalImgY = (startY - imgY) / scale
        originalWidth = width / scale
        originalHeight = height / scale
      }

      canvas.onmouseup = () => {
        isDrawing = false
      }

      dialog.appendChild(canvas)
      
      const buttonContainer = document.createElement('div')
      buttonContainer.style.display = 'flex'
      buttonContainer.style.justifyContent = 'space-between'
      buttonContainer.style.marginTop = '10px'

      const finishButton = document.createElement('button')
      finishButton.id = 'finishButton'
      finishButton.innerText = 'Finish'

      const cancelButton = document.createElement('button')
      cancelButton.id = 'cancelButton'
      cancelButton.innerText = 'Cancel'

      // Style both buttons
      const buttonStyle = {
        padding: '10px 20px',
        color: '#FFFFFF',
        border: 'none',
        borderRadius: '5px',
        fontSize: '16px',
        fontWeight: 'bold',
        boxShadow: '0px 4px 6px rgba(0, 0, 0, 0.1)',
        cursor: 'pointer',
        transition: 'all 0.3s ease'
      }

      Object.assign(finishButton.style, buttonStyle)
      Object.assign(cancelButton.style, buttonStyle)

      finishButton.style.backgroundColor = '#4CAF50'
      cancelButton.style.backgroundColor = '#f44336'

      // Add hover effects
      finishButton.onmouseover = () => {
        finishButton.style.backgroundColor = '#45A049'
        finishButton.style.transform = 'scale(1.05)'
      }
      finishButton.onmouseout = () => {
        finishButton.style.backgroundColor = '#4CAF50'
        finishButton.style.transform = 'scale(1)'
      }

      cancelButton.onmouseover = () => {
        cancelButton.style.backgroundColor = '#da190b'
        cancelButton.style.transform = 'scale(1.05)'
      }
      cancelButton.onmouseout = () => {
        cancelButton.style.backgroundColor = '#f44336'
        cancelButton.style.transform = 'scale(1)'
      }

      buttonContainer.appendChild(cancelButton)
      buttonContainer.appendChild(finishButton)
      dialog.appendChild(buttonContainer)
      document.body.appendChild(dialog)

      finishButton.onclick = () => {
        if (originalWidth && originalHeight) {
          this.model.set('properties', {
            image: image,
            load_x: Math.round(originalImgX),
            load_y: Math.round(originalImgY),
            load_width: Math.round(originalWidth),
            load_height: Math.round(originalHeight),
          })
          App.processor.process(this.model.id)
        }
        dialog.remove()
      }

      cancelButton.onclick = () => {
        dialog.remove()
      }
    }
  }

  onMouseDown(evt) {
    this.isDrawing = true
    const bbox = this.model.getBBox()
    this.startX = evt.clientX - bbox.x
    this.startY = evt.clientY - bbox.y
    this.model.attr('cropRect/visibility', 'visible')
  }

  onMouseMove(evt) {
    if (!this.isDrawing) return

    const bbox = this.model.getBBox()
    this.currentX = evt.clientX - bbox.x
    this.currentY = evt.clientY - bbox.y

    const x = Math.min(this.startX, this.currentX)
    const y = Math.min(this.startY, this.currentY)
    const width = Math.abs(this.currentX - this.startX)
    const height = Math.abs(this.currentY - this.startY)

    this.model.attr('cropRect', {
      x: x,
      y: y,
      width: width,
      height: height,
    })
  }

  onMouseUp() {
    this.isDrawing = false
  }

  onImageChange() {
    this.model.attr('cropRect/visibility', 'hidden')
  }
}

export class Crop extends Node {
  constructor(attributes, options) {
    super(attributes, options)
    this.on('change', (el, options) => {
      if (!options.inspector && !options.commandManager) return
      if (
        options.propertyPath === 'properties/load_x' ||
        options.propertyPath === 'properties/load_y' ||
        options.propertyPath === 'properties/load_width' ||
        options.propertyPath === 'properties/load_height'
      ) {
        App.processor.process(this.id)
      }
    })
  }

  defaults() {
    const defaults = super.defaults()
    return util.defaultsDeep(
      {
        type: 'processor.Crop',
        name: 'Crop',
        group: 'transform',

        size: {
          width: 200,
          height: 150,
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
            name: 'Image',
            type: 'image',
            property: 'image',
          },
        ],
        attrs: {
          image: {
            cursor: 'crosshair',
            width: 200,
            height: 150,
            x: 40,
            y: 40,
            href: 'workflow_assets/defaultImage.png',
            preserveAspectRatio: 'xMidYMid',
          },
          cropRect: {
            fill: 'rgba(0, 255, 0, 0.2)',
            stroke: '#00ff00',
            'stroke-width': 2,
            visibility: 'hidden',
          },
          size: {
            width: 200,
            height: 150,
          },
        },
      },
      defaults,
    )
  }

  action() {
    return __awaiter(this, void 0, void 0, function* () {
      const { image, load_width, load_height, load_x, load_y } = this.properties
      if (!image || !load_width || !load_height || !load_x || !load_y)
        return [null]
      try {
        const base64_image = convert_mat_to_base64(image)
        this.attr('image/href', 'data:image/png;base64,' + base64_image)
        if (load_width && load_height) {
          const x = Number(load_x)
          const y = Number(load_y)
          let width = Number(load_width)
          let height = Number(load_height)
          if (width < 0) width = -width
          if (height < 0) height = -height
          const rect = new cv.Rect(x, y, width, height)
          return [image.roi(rect).clone()]
        }

        return [null]
      } catch (error) {
        return [null]
      }
    })
  }

  getInspectorConfig() {
    const nodeConfig = super.getInspectorConfig()
    return util.defaultsDeep(nodeConfig, {
      inputs: {
        properties: {
          load_x: {
            type: 'number',
            label: 'X',
            attrs: {
              '.number': {
                disabled: !0,
              },
            },
          },
          load_y: {
            type: 'number',
            label: 'Y',
            attrs: {
              '.number': {
                disabled: !0,
              },
            },
          },
          load_width: {
            type: 'number',
            label: 'Width',
            attrs: {
              '.number': {
                disabled: !0,
              },
            },
          },
          load_height: {
            type: 'number',
            label: 'Height',
            attrs: {
              '.number': {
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
      .concat([
        'properties/load_x',
        'properties/load_y',
        'properties/load_width',
        'properties/load_height',
      ])
  }
}
