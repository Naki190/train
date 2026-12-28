var chartCPU = null
var chartRAM = null
var chartGPU = null
var chartDISK = null

function create_resource_chart() {
  fetch('/resource_manager')
    .then((response) => response.json())
    .then((data) => {
      const resouce_data = data.data
      let valueCPU = resouce_data.cpu_usage
      let valueRAM = resouce_data.ram_usage
      let valueGPU = resouce_data.gpu_usage
      let valueDISK = resouce_data.disk_usage
      let totalCPU = resouce_data.cpu_total
      let totalRAM = resouce_data.ram_total
      let totalGPU = resouce_data.gpu_total
      let totalDISK = resouce_data.disk_total
      let percentCPU = parseInt(valueCPU)
      let percentRAM = parseInt((valueRAM / totalRAM) * 100)
      let percentGPU = parseInt((valueGPU / totalGPU) * 100)
      let percentDISK = parseInt((valueDISK / totalDISK) * 100)

      document.getElementById('chart-CPU').innerHTML = ''
      document.getElementById('chart-RAM').innerHTML = ''
      document.getElementById('chart-GPU').innerHTML = ''
      document.getElementById('chart-DISK').innerHTML = ''
      var CPU = {
        chart: {
          height: 255,
          width: 198,
          type: 'radialBar',
          toolbar: {
            show: true,
          },
        },
        plotOptions: {
          radialBar: {
            startAngle: -135,
            endAngle: 225,
            hollow: {
              margin: 0,
              size: '70%',
              background: '#fff',
              image: undefined,
              imageOffsetX: 0,
              imageOffsetY: 0,
              position: 'front',
              dropShadow: {
                enabled: true,
                top: 3,
                left: 0,
                blur: 4,
                opacity: 0.24,
              },
            },
            track: {
              background: '#fff',
              strokeWidth: '67%',
              margin: 0, // margin is in pixels
              dropShadow: {
                enabled: true,
                top: -3,
                left: 0,
                blur: 4,
                opacity: 0.35,
              },
            },
            dataLabels: {
              showOn: 'always',
              name: {
                fontSize: '16px',
              },
              value: {
                color: 'black',
                fontWeight: '800',
                show: true,
              },
            },
          },
        },
        fill: {
          type: 'gradient',
          gradient: {
            shade: 'dark',
            type: 'horizontal',
            shadeIntensity: 0.5,
            gradientToColors: ['#ABE5A1'],
            inverseColors: true,
            opacityFrom: 1,
            opacityTo: 1,
            stops: [0, 100],
          },
        },
        series: [percentCPU],
        stroke: {
          lineCap: 'round',
        },
        labels: ['CPU'],
      }
      var RAM = {
        chart: {
          height: 255,
          width: 198,
          type: 'radialBar',
          toolbar: {
            show: true,
          },
        },
        plotOptions: {
          radialBar: {
            startAngle: -135,
            endAngle: 225,
            hollow: {
              margin: 0,
              size: '70%',
              background: '#fff',
              image: undefined,
              imageOffsetX: 0,
              imageOffsetY: 0,
              position: 'front',
              dropShadow: {
                enabled: true,
                top: 3,
                left: 0,
                blur: 4,
                opacity: 0.24,
              },
            },
            track: {
              background: '#fff',
              strokeWidth: '67%',
              margin: 0, // margin is in pixels
              dropShadow: {
                enabled: true,
                top: -3,
                left: 0,
                blur: 4,
                opacity: 0.35,
              },
            },
            dataLabels: {
              showOn: 'always',
              name: {
                fontSize: '16px',
              },
              value: {
                color: 'black',
                fontWeight: '800',
                show: true,
              },
            },
          },
        },
        fill: {
          type: 'gradient',
          gradient: {
            shade: 'dark',
            type: 'horizontal',
            shadeIntensity: 0.5,
            gradientToColors: ['#ABE5A1'],
            inverseColors: true,
            opacityFrom: 1,
            opacityTo: 1,
            stops: [0, 100],
          },
        },
        series: [percentRAM],
        stroke: {
          lineCap: 'round',
        },
        labels: ['RAM'],
      }
      var GPU = {
        chart: {
          height: 255,
          width: 198,
          type: 'radialBar',
          toolbar: {
            show: true,
          },
        },
        plotOptions: {
          radialBar: {
            startAngle: -135,
            endAngle: 225,
            hollow: {
              margin: 0,
              size: '70%',
              background: '#fff',
              image: undefined,
              imageOffsetX: 0,
              imageOffsetY: 0,
              position: 'front',
              dropShadow: {
                enabled: true,
                top: 3,
                left: 0,
                blur: 4,
                opacity: 0.24,
              },
            },
            track: {
              background: '#fff',
              strokeWidth: '67%',
              margin: 0, // margin is in pixels
              dropShadow: {
                enabled: true,
                top: -3,
                left: 0,
                blur: 4,
                opacity: 0.35,
              },
            },
            dataLabels: {
              showOn: 'always',
              name: {
                fontSize: '16px',
              },
              value: {
                color: 'black',
                fontWeight: '800',
                show: true,
              },
            },
          },
        },
        fill: {
          type: 'gradient',
          gradient: {
            shade: 'dark',
            type: 'horizontal',
            shadeIntensity: 0.5,
            gradientToColors: ['#ABE5A1'],
            inverseColors: true,
            opacityFrom: 1,
            opacityTo: 1,
            stops: [0, 100],
          },
        },
        series: [percentGPU],
        stroke: {
          lineCap: 'round',
        },
        labels: ['GPU'],
      }
      var DISK = {
        chart: {
          height: 255,
          width: 198,
          type: 'radialBar',
          toolbar: {
            show: true,
          },
        },
        plotOptions: {
          radialBar: {
            startAngle: -135,
            endAngle: 225,
            hollow: {
              margin: 0,
              size: '70%',
              background: '#fff',
              image: undefined,
              imageOffsetX: 0,
              imageOffsetY: 0,
              position: 'front',
              dropShadow: {
                enabled: true,
                top: 3,
                left: 0,
                blur: 4,
                opacity: 0.24,
              },
            },
            track: {
              background: '#fff',
              strokeWidth: '67%',
              margin: 0, // margin is in pixels
              dropShadow: {
                enabled: true,
                top: -3,
                left: 0,
                blur: 4,
                opacity: 0.35,
              },
            },
            dataLabels: {
              showOn: 'always',
              name: {
                fontSize: '16px',
              },
              value: {
                color: 'black',
                fontWeight: '800',
                show: true,
              },
            },
          },
        },
        fill: {
          type: 'gradient',
          gradient: {
            shade: 'dark',
            type: 'horizontal',
            shadeIntensity: 0.5,
            gradientToColors: ['#ABE5A1'],
            inverseColors: true,
            opacityFrom: 1,
            opacityTo: 1,
            stops: [0, 100],
          },
        },
        series: [percentDISK],
        stroke: {
          lineCap: 'round',
        },
        labels: ['DISK'],
      }
      if (chartCPU == null) {
        chartCPU = new ApexCharts(document.querySelector('#chart-CPU'), CPU)
        chartCPU.render()
      }
      if (chartRAM == null) {
        chartRAM = new ApexCharts(document.querySelector('#chart-RAM'), RAM)
        chartRAM.render()
      }
      if (chartGPU == null) {
        chartGPU = new ApexCharts(document.querySelector('#chart-GPU'), GPU)
        chartGPU.render()
      }
      if (chartDISK == null) {
        chartDISK = new ApexCharts(document.querySelector('#chart-DISK'), DISK)
        chartDISK.render()
      }
    })

  setInterval(update_resource_manager, 1000)
}

function update_resource_manager() {
  fetch('/resource_manager')
    .then((response) => response.json())
    .then((data) => {
      const resouce_data = data.data

      let valueCPU = resouce_data.cpu_usage
      let valueRAM = resouce_data.ram_usage
      let valueGPU = resouce_data.gpu_usage
      let valueDISK = resouce_data.disk_usage
      let totalCPU = resouce_data.cpu_total
      let totalRAM = resouce_data.ram_total
      let totalGPU = resouce_data.gpu_total
      let totalDISK = resouce_data.disk_total
      let percentCPU = parseInt(valueCPU)
      let percentRAM = parseInt((valueRAM / totalRAM) * 100)
      let percentGPU = parseInt((valueGPU / totalGPU) * 100)
      let percentDISK = parseInt((valueDISK / totalDISK) * 100)
      chartCPU.updateSeries([percentCPU])
      chartRAM.updateSeries([percentRAM])
      chartGPU.updateSeries([percentGPU])
      chartDISK.updateSeries([percentDISK])
    })
    .catch((error) => console.error('Error fetching status:', error))
}

var table_tools = new Tabulator('#statusTable_tools_settings', {
  responsiveLayout: 'collapse',
  height: '100%',
  layout: 'fitColumns',
  resizableColumnFit: false,
  autoResize: false,
  initialSort: [{ column: 'status', dir: 'desc' }],
  columns: [
    { title: 'Tool Name', field: 'tool_name', hozAlign: 'center' },
    { title: 'Status', field: 'status', hozAlign: 'center' },
    {
      title: 'Action',
      field: 'action',
      formatter: function (cell, formatterParams, onRendered) {
        return createActionButtons_tools(cell.getRow().getData())
      },
      hozAlign: 'center',
    },
  ],
})

function create_search_demo_table() {
  let check_backspace = false
  document
    .getElementById('search_input_tools')
    .addEventListener('keydown', function (event) {
      if (event.key === 'Backspace') {
        check_backspace = true
      }
    })
  document
    .getElementById('search_input_tools')
    .addEventListener('input', function (event) {
      const keyword = event.target.value.toLowerCase()
      if (keyword === '' || check_backspace) {
        updateTable_tools()
        check_backspace = false
      }
      const filteredData = table_tools
        .getData()
        .filter((data) => data.tool_name.toLowerCase().includes(keyword))
      table_tools.setData(filteredData)
    })
}

function updateTable_tools() {
  var table_data = []
  fetch('/tool_manager/get_all_tools')
    .then((response) => response.json())
    .then((data) => {
      data.data.tools.forEach((tool) => {
        table_data.push({
          tool_name: tool.tool_name,
          status: tool.status,
          action: tool,
        })
      })
      const keyword = document
        .getElementById('search_input_tools')
        .value.toLowerCase()
      const filteredData = table_data.filter((data) =>
        data.tool_name.toLowerCase().includes(keyword),
      )
      table_tools.setData(filteredData)
    })
}
function updateTable_demo() {
  if (typeof window.refreshDemoToolsTable === 'function') {
    return window.refreshDemoToolsTable();
  }
  fetch('/tool_manager/get_all_tools')
    .then((response) => response.json())
    .then((data) => {
      var tool_names = document.getElementById('tool_names')
      tool_names.innerHTML = ''
      data.data.tools.forEach((tool) => {
        if (tool.status) {
          var option = document.createElement('option')
          option.value = tool.tool_name
          option.text = tool.tool_name
          tool_names.appendChild(option)
        }
      })
      const keyword = document
        .getElementById('search_input_demo')
        .value.toLowerCase()
      const filteredData = data.data.tools.filter(
        (status) =>
          status.tool_name.toLowerCase().includes(keyword) ||
          status.project_name.toLowerCase().includes(keyword) ||
          status.tool_type.toLowerCase().includes(keyword),
      )
      table_demo.replaceData(filteredData)
    })
    .catch((error) => console.error('Error fetching status:', error))
}

function createActionButtons_tools(tool) {
  const status = tool.status
  var buttons = []

  if (status) {
    var stopButton = `<button class="btn btn-danger" onclick="stop_demo('${tool.tool_name}')">Stop</button>`
    buttons.push(stopButton)
  } else {
    var openButton = `<button class="btn btn-info" onclick="open_demo('${tool.tool_name}')">Open</button>`
    buttons.push(openButton)
  }

  return `<div>${buttons.join(' ')}</div>`
}
function open_demo(toolName) {
  fetch(`/tool_manager/open_tool`, {
    method: 'POST',
    body: JSON.stringify({ training_name: toolName }),
    headers: {
      'Content-Type': 'application/json',
    },
  })
    .then((response) => response.json())
    .then((data) => {
      if (data.status) {
        Swal.fire({
          title: 'Success',
          text: 'Open demo successfully',
          type: 'success',
          showConfirmButton: true,
        })
        updateTable_tools()
      } else {
        Swal.fire({
          title: 'Error',
          text: data.message,
          type: 'error',
          showConfirmButton: true,
        })
      }
    })
    .catch((error) => {
      Swal.fire({
        title: 'Error',
        text: error.message,
        type: 'error',
        showConfirmButton: true,
      })
    })
}

function delete_demo(toolName) {
  fetch(`/tool_manager/delete_tool`, {
    method: 'POST',
    body: JSON.stringify({ training_name: toolName }),
    headers: {
      'Content-Type': 'application/json',
    },
  })
    .then((response) => response.json())
    .then((data) => {
      if (data.status) {
        Swal.fire({
          title: 'Success',
          text: 'Delete demo successfully',
          type: 'success',
          showConfirmButton: true,
        })
        updateTable_tools()
        updateTable_demo()
      } else {
        Swal.fire({
          title: 'Error',
          text: data.message,
          type: 'error',
          showConfirmButton: true,
        })
      }
    })
}

function stop_demo(toolName) {
  fetch(`/tool_manager/stop_tool`, {
    method: 'POST',
    body: JSON.stringify({ training_name: toolName }),
    headers: {
      'Content-Type': 'application/json',
    },
  })
    .then((response) => response.json())
    .then((data) => {
      if (data.status) {
        Swal.fire({
          title: 'Success',
          text: 'Stop demo successfully',
          type: 'success',
          showConfirmButton: true,
        })
        updateTable_tools()
        updateTable_demo()
      } else {
        Swal.fire({
          title: 'Error',
          text: data.message,
          type: 'error',
          showConfirmButton: true,
        })
      }
    })
    .catch((error) => {
      Swal.fire({
        title: 'Error',
        text: error.message,
        type: 'error',
        showConfirmButton: true,
      })
    })
}
function open_demo(toolName) {
  fetch(`/tool_manager/open_tool`, {
    method: 'POST',
    body: JSON.stringify({ training_name: toolName }),
    headers: {
      'Content-Type': 'application/json',
    },
  })
    .then((response) => response.json())
    .then((data) => {
      if (data.status) {
        Swal.fire({
          title: 'Success',
          text: 'Open demo successfully',
          type: 'success',
          showConfirmButton: true,
        })
        updateTable_tools()
        updateTable_demo()
      } else {
        Swal.fire({
          title: 'Error',
          text: data.message,
          type: 'error',
          showConfirmButton: true,
        })
      }
    })
    .catch((error) => {
      Swal.fire({
        title: 'Error',
        text: error.message,
        type: 'error',
        showConfirmButton: true,
      })
    })
}

document.addEventListener('DOMContentLoaded', function () {
  create_search_demo_table()
  create_resource_chart()
  updateTable_tools()
})
//load menu
document.addEventListener('DOMContentLoaded', function () {
  // Helper function to set active menu item
  function setActiveMenuItem(activeIds, inactiveIds) {
    activeIds.forEach(id => {
      const element = document.getElementById(id)
      if (element) {
        element.classList.add('mm-active')
        // For parent menu items that need to show submenu
        if (element.closest('ul').id === 'ai-submenu' || 
            element.closest('ul').id === 'data-manager-submenu' ||
            element.closest('ul').id === 'workflow-submenu') {
          element.closest('ul').classList.add('mm-show')
          element.closest('li').classList.add('mm-active')
        }
      }
    })
    
    inactiveIds.forEach(id => {
      const element = document.getElementById(id)
      if (element) {
        element.classList.remove('mm-active')
        // Also remove mm-show from parent submenus
        if (element.closest('ul')) {
          element.closest('ul').classList.remove('mm-show')
          element.closest('li').classList.remove('mm-active')
        }
      }
    })
  }

  const path = window.location.pathname
  const commonInactiveIds = [
    'scroll-home',
    'scroll-project-manager',
    'scroll-data-manager',
    'scroll-ai-training', 
    'scroll-ai-workflow',
    'scroll-data-manager-label',
    'scroll-workflow-manager',
    'scroll-workflow-demo',
    'scroll-ai-demo',
    'scroll-project-ai',
    'scroll-workflow'
  ]

  const routes = {
    '/': {
      active: ['scroll-home'],
      inactive: commonInactiveIds.filter(id => id !== 'scroll-home')
    },
    '/project_manager': {
      active: ['scroll-project-manager'],
      inactive: commonInactiveIds.filter(id => id !== 'scroll-project-manager')
    },
    '/data_manager': {
      active: ['scroll-data-manager'],
      inactive: commonInactiveIds.filter(id => id !== 'scroll-data-manager')
    },
    '/ai_training': {
      active: ['scroll-project-ai', 'scroll-ai-training'],
      inactive: commonInactiveIds.filter(id => !['scroll-project-ai', 'scroll-ai-training'].includes(id))
    },
    '/ai_workflow': {
      active: ['scroll-workflow', 'scroll-ai-workflow'],
      inactive: commonInactiveIds.filter(id => !['scroll-workflow', 'scroll-ai-workflow'].includes(id))
    },
    '/ai_demo': {
      active: ['scroll-project-ai', 'scroll-ai-demo'],
      inactive: commonInactiveIds.filter(id => !['scroll-project-ai', 'scroll-ai-demo'].includes(id))
    },
    '/data_manager': {
      active: ['scroll-data-manager-label'],
      inactive: commonInactiveIds.filter(id => id !== 'scroll-data-manager-label')
    },
    '/workflow_manager': {
      active: ['scroll-workflow', 'scroll-workflow-manager'],
      inactive: commonInactiveIds.filter(id => !['scroll-workflow', 'scroll-workflow-manager'].includes(id))
    },
    '/workflow_demo': {
      active: ['scroll-workflow', 'scroll-workflow-demo'],
      inactive: commonInactiveIds.filter(id => !['scroll-workflow', 'scroll-workflow-demo'].includes(id))
    }
  }

  const currentRoute = routes[path]
  if (currentRoute) {
    setActiveMenuItem(currentRoute.active, currentRoute.inactive)
  }
  
})

