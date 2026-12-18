#!/bin/sh
# index.html의 css/js 주소에 ?v=날짜를 붙여서 브라우저가 예전 파일을 안 쓰게 한다
v=$(date -u +%Y%m%d%H%M)
sed -i -E "s#(href=\"style\.css|src=\"(data|sf|app)\.js)(\?v=[0-9]+)?\"#\1?v=$v\"#g" index.html
