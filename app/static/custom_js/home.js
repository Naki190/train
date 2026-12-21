var charts = []
var chartCPU_home = null
var chartRAM_home = null
var chartGPU_home = null
var chartDISK_home = null
const num_training = 5

function create_chart_options(chart_name) {
  return {
    chart: {
      height: 350,
      type: 'area',
      zoom: {
        enabled: false,
      },
    },
    dataLabels: {
      enabled: false,
    },
    stroke: {
      curve: 'straight',
    },
    series: [
      {
        name: 'train',
        data: [],
      },
      {
        name: 'val',
        data: [],
      },
    ],
    title: {
      text: chart_name,
      align: 'left',
      style: {
        fontSize: '14px',
      },
    },
    xaxis: {
      axisBorder: { show: false },
      axisTicks: { show: false },
      min: 0,
      show: true
    },
    yaxis: {
      tickAmount: 4,
      labels: {
        style: { color: '#8e8da4' },
        offsetY: -7,
      },
      axisBorder: { show: false },
      axisTicks: { show: false },
      max: chart_name === "accuracy" ? 1 : undefined,
      min: 0,
      show: true
    },
    fill: {
      opacity: 0.5,
    },

    grid: {
      yaxis: { lines: { offsetX: -30 } },
      padding: { left: 20 },
    },
  }
}

function create_training_chart_home() {
  let accuracy_chart_name = 'accuracy'
  let loss_chart_name = 'loss'
  for (let i = 0; i < num_training; i++) {
    let accuracy_chart_options = create_chart_options(accuracy_chart_name)
    let loss_chart_options = create_chart_options(loss_chart_name)
    let accuracy_chart_container = document.getElementById(
      `chart-apex-accuracy-${i}`,
    )
    let loss_chart_container = document.getElementById(`chart-apex-loss-${i}`)
    let accuracy_chart = new ApexCharts(
      accuracy_chart_container,
      accuracy_chart_options,
    )
    let loss_chart = new ApexCharts(loss_chart_container, loss_chart_options)
    accuracy_chart.render()
    loss_chart.render()
    charts.push([accuracy_chart, loss_chart])
  }
}

function get_top_5_chart_data() {
  fetch('/ai_training/top_5_chart_data')
    .then((response) => response.json())
    .then((data) => {
      const chart_datas = data.chart_datas
      for (let i = 0; i < chart_datas.length; i++) {
        try {
          document.getElementById(`chart-apex-row-${i}`).style.display = 'block'
          let chart_name = chart_datas[i].training_name
          let loss_train = chart_datas[i].data.loss.train
          let loss_val = chart_datas[i].data.loss.val
          let accuracy_train = chart_datas[i].data.accuracy.train
          let accuracy_val = chart_datas[i].data.accuracy.val
          let accuracy_data_train = []
          let accuracy_data_val = []
          let loss_data_train = []
          let loss_data_val = []
          for (let j = 0; j < accuracy_train.length; j++) {
            accuracy_data_train.push({ x: j, y: accuracy_train[j] })
          }
          for (let j = 0; j < accuracy_val.length; j++) {
            accuracy_data_val.push({ x: j, y: accuracy_val[j] })
          }
          for (let j = 0; j < loss_train.length; j++) {
            loss_data_train.push({ x: j, y: loss_train[j] })
          }
          for (let j = 0; j < loss_val.length; j++) {
            loss_data_val.push({ x: j, y: loss_val[j] })
          }
          let data_accuracy = [
            { name: 'train', data: accuracy_data_train },
            { name: 'val', data: accuracy_data_val },
          ]
          let data_loss = [
            { name: 'train', data: loss_data_train },
            { name: 'val', data: loss_data_val },
          ]
          charts[i][0].updateSeries(data_accuracy)
          charts[i][1].updateSeries(data_loss)
          document.getElementById(
            `chart-apex-accuracy-title-${i}`,
          ).innerText = chart_name
        } catch (error) {}
      }
      for (let i = chart_datas.length; i < num_training; i++) {
        document.getElementById(`chart-apex-row-${i}`).style.display = 'none'
      }
    })
}

function create_top_5_chart() {}

function create_resource_chart_home() {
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
      if (chartCPU_home == null) {
        chartCPU_home = new ApexCharts(
          document.querySelector('#chart-CPU-home'),
          CPU,
        )
        chartCPU_home.render()
      }
      if (chartRAM_home == null) {
        chartRAM_home = new ApexCharts(
          document.querySelector('#chart-RAM-home'),
          RAM,
        )
        chartRAM_home.render()
      }
      if (chartGPU_home == null) {
        chartGPU_home = new ApexCharts(
          document.querySelector('#chart-GPU-home'),
          GPU,
        )
        chartGPU_home.render()
      }
      if (chartDISK_home == null) {
        chartDISK_home = new ApexCharts(
          document.querySelector('#chart-DISK-home'),
          DISK,
        )
        chartDISK_home.render()
      }
    })
    .catch((error) => console.error('Error fetching status:', error))
}

function update_resource_manager_home() {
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
      chartCPU_home.updateSeries([percentCPU])
      chartRAM_home.updateSeries([percentRAM])
      chartGPU_home.updateSeries([percentGPU])
      chartDISK_home.updateSeries([percentDISK])
    })
    .catch((error) => console.error('Error fetching status:', error))
}

document.addEventListener('DOMContentLoaded', function () {
  create_training_chart_home()
  create_resource_chart_home()
  get_top_5_chart_data()
  setInterval(update_resource_manager_home, 1000)
  setInterval(get_top_5_chart_data, 1000)
})
