pyinstaller --noconsole \
--hidden-import=torch \
--hidden-import=torch._C \
--hidden-import=passlib.handlers.bcrypt \
--hidden-import=multiprocessing \
--hidden-import=multiprocessing.pool \
--hidden-import=multiprocessing.managers \
--hidden-import=multiprocessing.shared_memory \
--hidden-import=multiprocessing.resource_tracker \
--hidden-import=PIL._tkinter_finder \
--icon=app/assets/images/ims_logo.png \
--noupx \
--onedir \
--noconfirm \
app.py

cp -r weights dist/app
cp .env dist/app
mkdir -p dist/app/app/
cp -r app/* dist/app/app
