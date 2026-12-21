$(function () {
  $('.page-link').click(function () {
    $('.page-item').removeClass('active');
    var onClass = $(this).closest('.page-item');
    onClass.addClass('active');
    var pageNumber = parseInt($(this).text().trim(), 10);
    $('.row.justify-content-around').empty();
    for (var i = 0; i < pageNumber; i++) {
      var newElement = `
      <div class="col-3">
          <div class="main-card mb-1 card text-center">
              <div class="card-image-detail">
                  <h5>${pageNumber}</h5> <!-- Hiển thị số trang -->
                  <img class="d-block img-obj-fit" src="" id="image-result-${i}" alt="Card image cap">
          </div>
      </div>`;
      $('.row.justify-content-around').append(newElement);
    }
  });
});
$(document).ready(function () {
  $('#start-btn').on('click', function () {
    var status = $('#start-btn').text() == 'Start';
    fetch('/set_running_status', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ running_status: status }),
    });


    if ($('#start-btn').text() === 'Start') {
      $('#start-btn').text('Continue').attr('id', 'continue-btn');
      $('.vertical-nav-menu.metismenu').metisMenu('dispose');
      $('.vertical-nav-menu.metismenu > li > a').off('click').on('click', function (e) {
        e.preventDefault();
        var $parent = $(this).parent('li');
        var $submenu = $parent.children('ul');
        if ($submenu.length) {
          $submenu.slideToggle('fast');
        }
        $parent.siblings('li').removeClass('mm-active').children('ul').slideUp('fast');
      });


    }
    else {
      $('#continue-btn').text('Start').attr('id', 'start-btn');
      $('.vertical-nav-menu.metismenu').metisMenu();
      $('.vertical-nav-menu.metismenu > li > a').off('click');
    }
  });
  $('#continue-btn').on('click', function () {

  });
});

$(document).ready(function () {
  $('#simulate-btn').on('click', function () {
    fetch('/simulate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ running_status: status }),
    });
  });
}
);



function connectWebSocket() {
  var ws = new WebSocket("/ws");
  ws.onmessage = function (event) {
    const data = JSON.parse(event.data);
    const image = "data:image/jpeg;base64," + data.image;
    const message = data.message;
    const result = data.result;
    const score = data.score;
    const index = data.index;
    $('#image-result-main').attr('src', image);
    $('#messages-result-main').val(message);
    $('#score-result-main').val(score);
    if (result) {
      $('#result-main').removeClass('bg-danger-custom-main').addClass('bg-success-custom-main');
    }
    else {
      $('#result-main').removeClass('bg-success-custom-main').addClass('bg-danger-custom-main');
    }
    // set with index div result
    $('#image-result-' + index).attr('src', image);
    $('#messages-result-' + index).val(message);
    $('#score-result-' + index).val(score);
    if (result) {
      $('#result-' + index).removeClass('bg-danger-custom-main').addClass('bg-success-custom-main');
    }
    else {
      $('#result-' + index).removeClass('bg-success-custom-main').addClass('bg-danger-custom-main');
    };

  }
}

connectWebSocket();