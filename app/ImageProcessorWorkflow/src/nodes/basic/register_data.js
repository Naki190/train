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
import {
  check_register_dataset_from_workflow,
  get_all_project_names_sync,
  register_dataset_from_workflow,
} from '../../functions'
import { util } from '@joint/plus'
import Swal from 'sweetalert2'

function showExportDialog(data_type, project_names) {
  const dataTypeHtml = data_type
    ? `
    <div class="form-group" style="margin-bottom: 24px; width: 100%; max-width: 400px;">
      <label style="display: block; margin-bottom: 10px; color: #34495E; font-weight: 600; font-size: 16px;">
        Data Type
      </label>
      <input id="data-type" type="text" class="swal2-input" value="${data_type}" disabled required
        style="
          width: 80%;
          padding: 12px;
          border: 1px solid #BDC3C7;
          border-radius: 8px;
          font-size: 15px;
          background-color: #f5f5f5;
          box-shadow: 0 2px 5px rgba(0, 0, 0, 0.1);
        "
      >
    </div>
  `
    : `
    <div class="form-group" style="margin-bottom: 24px; width: 100%; max-width: 400px;">
      <label for="data-type" style="display: block; margin-bottom: 10px; color: #34495E; font-weight: 600; font-size: 16px;">
        Data Type
      </label>
      <select id="data-type" class="swal2-select" required
        style="
          width: 80%;
          padding: 12px;
          border: 1px solid #BDC3C7;
          border-radius: 8px;
          font-size: 15px;
          background-color: white;
          box-shadow: 0 2px 5px rgba(0, 0, 0, 0.1);
          cursor: pointer;
          transition: all 0.3s ease;
        "
        onFocus="this.style.borderColor='#1ABC9C'; this.style.boxShadow='0 2px 5px rgba(26, 188, 156, 0.3)';"
        onBlur="this.style.borderColor='#BDC3C7'; this.style.boxShadow='0 2px 5px rgba(0, 0, 0, 0.1)';"
      >
        <option value="Raw_Blue Dataset">Blue Dataset</option>
        <option value="Raw_Green Dataset">Green Dataset</option>
        <option value="Raw_Red Dataset">Red Dataset</option>
        <option value="Raw_Seg Dataset">Seg Dataset</option>
      </select>
    </div>
  `

  return Swal.fire({
    title:
      '<span style="color: #34495E; font-size: 26px; font-weight: bold;">Register Data</span>',
    html: `
      <div style="
        padding: 24px;
        background: #F7F9FB;
        border-radius: 16px;
        display: inline-table;
        flex-direction: column;
        align-items: center;
      ">
        ${dataTypeHtml}
        <div class="form-group" style="margin-bottom: 24px; width: 100%; max-width: 400px;">
          <label for="dataset-name" style="display: block; margin-bottom: 10px; color: #34495E; font-weight: 600; font-size: 16px;">
            Dataset Name
          </label>
          <input id="dataset-name" class="swal2-input" placeholder="Enter dataset name (minimum 4 characters)" required
            style="
              width: 80%;
              padding: 12px; 
              border: 1px solid #BDC3C7; 
              border-radius: 8px; 
              font-size: 15px; 
              box-shadow: 0 2px 5px rgba(0, 0, 0, 0.1);
              transition: all 0.3s ease;
            "
            minlength="4"
            onFocus="this.style.borderColor='#1ABC9C'; this.style.boxShadow='0 2px 5px rgba(26, 188, 156, 0.3)';"
            onBlur="this.style.borderColor='#BDC3C7'; this.style.boxShadow='0 2px 5px rgba(0, 0, 0, 0.1)';">
        </div>
        <div class="form-group" style="margin-bottom: 24px; width: 100%; max-width: 400px;">
          <label for="dataset-info" style="display: block; margin-bottom: 10px; color: #34495E; font-weight: 600; font-size: 16px;">
            Dataset Information
          </label>
          <input id="dataset-info" class="swal2-input" placeholder="Enter dataset information" required
            style="
              width: 80%;
              padding: 12px; 
              border: 1px solid #BDC3C7; 
              border-radius: 8px; 
              font-size: 15px; 
              box-shadow: 0 2px 5px rgba(0, 0, 0, 0.1);
              transition: all 0.3s ease;
            "
            onFocus="this.style.borderColor='#1ABC9C'; this.style.boxShadow='0 2px 5px rgba(26, 188, 156, 0.3)';"
            onBlur="this.style.borderColor='#BDC3C7'; this.style.boxShadow='0 2px 5px rgba(0, 0, 0, 0.1)';">
        </div>
        <div class="form-group" style="width: 100%; max-width: 400px;">
          <label for="project-name" style="display: block; margin-bottom: 10px; color: #34495E; font-weight: 600; font-size: 16px;">
            Project Name
          </label>
          <select id="project-name" class="swal2-select" required
            style="
              width: 80%;
              padding: 12px; 
              border: 1px solid #BDC3C7; 
              border-radius: 8px; 
              font-size: 15px; 
              background-color: white; 
              box-shadow: 0 2px 5px rgba(0, 0, 0, 0.1); 
              cursor: pointer; 
              transition: all 0.3s ease;
            "
            onFocus="this.style.borderColor='#1ABC9C'; this.style.boxShadow='0 2px 5px rgba(26, 188, 156, 0.3)';"
            onBlur="this.style.borderColor='#BDC3C7'; this.style.boxShadow='0 2px 5px rgba(0, 0, 0, 0.1)';">
            ${project_names
        .map(
          (project_name) =>
            `<option value="${project_name}">${project_name}</option>`,
        )
        .join('')}
          </select>
        </div>
      </div>
    `,
    showCancelButton: true,
    confirmButtonText: 'Register',
    confirmButtonColor: '#1ABC9C',
    cancelButtonColor: '#E74C3C',
    position: 'center',
    width: '320px',
    background: '#FFFFFF',
    showClass: {
      popup: 'animate__animated animate__fadeIn',
    },
    customClass: {
      confirmButton: 'swal2-confirm-custom',
      cancelButton: 'swal2-cancel-custom',
    },
    buttonsStyling: true,
    preConfirm: validateExportForm,
  })
}

function validateExportForm() {
  const datasetName = document.getElementById('dataset-name').value
  const projectName = document.getElementById('project-name').value
  const dataType = document.getElementById('data-type').value
  const dataInformation = document.getElementById('dataset-info').value

  if (!datasetName) {
    Swal.showValidationMessage(
      '<i class="fas fa-exclamation-circle"></i> Please enter dataset name',
    )
    return false
  } else if (datasetName.length < 4) {
    Swal.showValidationMessage(
      '<i class="fas fa-exclamation-circle"></i> Dataset name must be at least 4 characters',
    )
    return false
  }
  if (!projectName) {
    Swal.showValidationMessage(
      '<i class="fas fa-exclamation-circle"></i> Please select a project',
    )
    return false
  }
  if (!dataType) {
    Swal.showValidationMessage(
      '<i class="fas fa-exclamation-circle"></i> Please select a data type',
    )
    return false
  }
  if (!dataInformation) {
    Swal.showValidationMessage(
      '<i class="fas fa-exclamation-circle"></i> Please enter dataset information',
    )
    return false
  }
  return { datasetName, projectName, dataType, dataInformation }
}

function showErrorDialog() {
  return Swal.fire({
    icon: 'error',
    title: '<span style="color: #dc3545">Error</span>',
    text: 'Cannot register dataset',
    position: 'center',
    background: '#ffffff',
    showClass: {
      popup: 'animate__animated animate__fadeIn',
    },
  })
}

export class RegisterData extends Node {
  initialize(attributes, options) {
    super.initialize(attributes, options)
  }

  preinitialize() {
    super.preinitialize()
    const markup = util.svg/* xml */ `
            <foreignObject @selector="foreignObject">
                <div @selector="content" xmlns="http://www.w3.org/1999/xhtml">
                    <input 
                        type="button" 
                        value="Register" 
                        onclick="window.checkAndExport()" 
                        style="background-color: #4CAF50; width: 50%; height: 50%; color: white; padding: 12px 24px; border: none; border-radius: 8px; cursor: pointer; font-size: 14px; font-weight: 600; box-shadow: 0 2px 4px rgba(0,0,0,0.1); transition: all 0.3s ease;" 
                        onmouseover="this.style.backgroundColor='#45a049'"
                        onmouseout="this.style.backgroundColor='#4CAF50'"
                    />                
                </div>
            </foreignObject>
        `
    this.markup = this.markup.concat(markup)
    window.checkAndExport = () => {
      const exportData = this.properties.export_data
      console.log("exportData", exportData)
      if (exportData) {
        const [status, data_type] = check_register_dataset_from_workflow()
        if (status) {
          let project_names = get_all_project_names_sync()
          showExportDialog(data_type, project_names).then((result) => {
            if (result.isConfirmed) {
              let dataset_name = result.value.datasetName
              let project_name = result.value.projectName
              let data_type = result.value.dataType
              let data_information = result.value.dataInformation
              const [res_status, res_message] = register_dataset_from_workflow(
                dataset_name,
                project_name,
                data_type,
                data_information,
              )
              if (res_status) {
                Swal.fire({
                  icon: 'success',
                  title: '<span style="color: #4CAF50">Success</span>',
                  text: 'Dataset registered successfully',
                  position: 'center',
                  background: '#ffffff',
                  showConfirmButton: false,
                })

              } else {
                Swal.fire({
                  icon: 'error',
                  title: '<span style="color: #dc3545">Error</span>',
                  text: res_message,
                  position: 'center',
                  background: '#ffffff',
                })
              }
            }
          })
        } else {
          Swal.fire({
            icon: 'error',
            title: '<span style="color: #dc3545">Error</span>',
            text: data_type,
            position: 'center',
            background: '#ffffff',
          })
        }
      } else {
        showErrorDialog()
      }
    }
  }

  constructor(attributes, options) {
    super(attributes, options)

    this.on('change', (el, options) => {
      if (!options.inspector && !options.commandManager) return
      if (options.propertyPath === 'properties/export_data') {
        App.processor.process(this.id)
      }
    })
  }

  defaults() {
    const defaults = super.defaults()
    return util.defaultsDeep(
      {
        size: {
          width: 200,
          height: 80,
        },
        type: 'processor.RegisterData',
        name: 'Register Data',
        group: 'basic',
        inputSettings: [
          {
            name: 'ExportData',
            type: 'boolean',
            property: 'export_data',
          },
        ],
        outputSettings: [],
        attrs: {
          foreignObject: {
            width: 'calc(w)',
            height: 'calc(h-32)',
            x: 90,
            y: 34,
          },
        },
      },
      defaults,
    )
  }

  action() {
    return __awaiter(this, void 0, void 0, function* () {
      return []
    })
  }

  getFileAttributes() {
    return super.getFileAttributes()
  }
}
