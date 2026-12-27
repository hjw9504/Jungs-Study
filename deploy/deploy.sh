#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

target=$(cat deploy/path.txt)
# 기존 사이트나 상위 디렉터리를 비우지 않도록 전용 하위 경로만 허용합니다.
if [[ ! $target =~ ^/var/www/html/[a-zA-Z0-9_][a-zA-Z0-9_.-]*$ ]]; then
  echo 'deploy/path.txt에 /var/www/html 하위 전용 폴더를 지정하세요.' >&2
  exit 1
fi

key=/Users/hanjungwoo/.ssh/id_ed25519
server=linuxuser@64.176.241.143

PUBLIC_URL=/ npm run build
if [[ -d build/login ]]; then
  echo 'build/login 폴더가 /login 페이지와 충돌합니다. 정적 파일 경로를 변경하세요.' >&2
  exit 1
fi
COPYFILE_DISABLE=1 tar --no-xattrs -cvf build.tar ./build
url="https://jungs-auth.dev/"
scp -i "$key" build.tar "$server:jungs-study-build.tar"
ssh -i "$key" "$server" "bash -s -- '$target'" <<'REMOTE'
set -euo pipefail
target=$1
test -d /var/www/html
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
tar -xvf ~/jungs-study-build.tar -C "$work"
test -s "$work/build/index.html"
test ! -L "$target"
sudo mkdir -p "$target"
if [[ -n $(ls -A "$target") && ! -f "$target/.jungs-study" ]]; then
  echo "기존 배포 폴더를 확인하세요: $target" >&2
  exit 1
fi
sudo touch "$target/.jungs-study"
sudo rm -rf "$target"/*
sudo cp -r "$work/build/"* "$target/"
sudo chmod -R 755 "$target"
REMOTE

echo "업로드 완료. $url 확인 중"
for page in "$url" "${url}login"; do
  if ! curl -fsSL --max-time 15 "$page" | cmp -s build/index.html -; then
    echo "서버 응답이 배포한 index.html과 일치하는지 확인하지 못했습니다: $page" >&2
    exit 1
  fi
done
echo "배포 확인 완료 $url"
