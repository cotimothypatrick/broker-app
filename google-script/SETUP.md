# Google setup, once, on the PC or MacBook

1. Open https://script.google.com and choose **New project**. Name it `Broker app`.
2. Delete what is in `Code.gs` and paste all of our `Code.gs`.
3. Open **Project Settings** (the gear) and tick **Show "appsscript.json" manifest file in editor**.
4. Go back to the editor, open `appsscript.json`, and replace it with ours. Save.
5. Pick `setup` at the top, choose **Run**, and allow access. It asks only for files this app makes.
6. Choose **Deploy > New deployment > Web app**. Execute as: **Me**. Who has access: **Anyone**. Deploy, then copy the web app address.
7. In `Code.gs`, paste the address into `showCode`, save, pick `showCode`, and Run. Copy the long code it prints.
8. Open the app on each device and paste that code once. Keep the code private.
