import { ui } from '@joint/plus'
import { getToolbarConfig } from './toolbar-config'
import { getFileFromGraph, resetGraphFromFile } from '../file/file'
import { App } from '../app'
import Swal from 'sweetalert2'

import {
  load_form_load_workflow,
  save_workflow,
  load_workflow,
  load_form_save_workflow,
} from '../functions'

export class ToolbarService {
  constructor(element, cmd, graph) {
    this.element = element
    this.cmd = cmd
    this.graph = graph
    const { tools, groups } = getToolbarConfig()

    this.toolbar = new ui.Toolbar({
      groups: groups,
      el: element,
      tools: tools,
      autoToggle: true,
      references: { commandManager: cmd },
    })

    this.fileTools = [
      {
        action: 'new',
        content: 'New file',
      },
      {
        action: 'load',
        content: 'Load file',
      },
      {
        action: 'save',
        content: 'Save file',
      },
    ]

    this.toolbar.on('file:pointerclick', (_evt) => {
      const contextToolbar = new ui.ContextToolbar({
        target: this.toolbar.getWidgetByName('file').el,
        root: this.toolbar.el,
        padding: 0,
        vertical: true,
        position: 'bottom-left',
        anchor: 'top-left',
        tools: this.fileTools,
      })

      contextToolbar.on('action:load', () => {
        contextToolbar.remove()
        const form = load_form_load_workflow()
        document.body.appendChild(form)
        form.addEventListener('submit', (e) => {
          e.preventDefault()
          const data = load_workflow()
          if (data[0]) {
            Swal.fire({
              title: 'Success',
              icon: 'success',
              text: 'Project loaded successfully',
              type: 'success',
              showConfirmButton: true,
            })
            App.processor.reset()
            resetGraphFromFile(graph, data[1])
            this.cmd.reset()
            const appBody = document.querySelector('.app-body')
            appBody.style.opacity = '1'
            form.remove()
          } else {
            Swal.fire({
              title: 'Error',
              icon: 'error',
              text: data[1],
              type: 'error',
              showConfirmButton: true,
            })
        
          }
        })
      })

      contextToolbar.on('action:save', () => {
        contextToolbar.remove()
        const json_data = JSON.stringify(getFileFromGraph(graph))
        const form = load_form_save_workflow();
        document.body.appendChild(form);
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const data = save_workflow(json_data);
            if (data[0]) {
                Swal.fire({
                    title: 'Success',
                    icon: 'success',
                    text: 'Project saved successfully',
                    type: 'success',
                    showConfirmButton: true
                });
                const appBody = document.querySelector('.app-body');
                appBody.style.opacity = '1';
                form.remove();
            } else {
                Swal.fire({
                    title: 'Error',
                    text: data[1],
                    icon: 'error',
                    type: 'error',
                showConfirmButton: true
            });
          }
        })
      })

      contextToolbar.on('action:new', () => {
        contextToolbar.remove()
        graph.resetCells([])
        App.processor.reset()
        this.cmd.reset()
      })

      contextToolbar.render()
    })

    this.toolbar.render()
  }
}
