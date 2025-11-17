// firebase-files.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getStorage, ref as sRef, uploadBytes, getDownloadURL, deleteObject } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";
import { getFirestore, collection, addDoc, getDocs, query, orderBy, doc, deleteDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDCYozNKOszcHKWpuvN2C5fK2l0Kjhs4FY",
  authDomain: "nemo2k7-ielts.firebaseapp.com",
  projectId: "nemo2k7-ielts",
  storageBucket: "nemo2k7-ielts.firebasestorage.app",
  messagingSenderId: "416620155280",
  appId: "1:416620155280:web:1841f1ac64083ce13f2315"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const provider = new GoogleAuthProvider();
const storage = getStorage(app);
const db = getFirestore(app);

// UI refs
const fmLogin = document.getElementById('fm-login');
const fmLogout = document.getElementById('fm-logout');
const fmUser = document.getElementById('fm-user');
const fmUploader = document.getElementById('fm-uploader');
const fmFile = document.getElementById('fm-file');
const fmUpload = document.getElementById('fm-upload');
const fmStatus = document.getElementById('fm-status');
const fmList = document.getElementById('fm-list');

// Auth handlers
fmLogin.onclick = () => signInWithPopup(auth, provider).catch(e=>alert('Login failed: '+e.message));
fmLogout.onclick = () => signOut(auth);

onAuthStateChanged(auth, async (user) => {
  if(user){
    fmUser.textContent = `Hi, ${user.displayName} (${user.email})`;
    fmLogin.classList.add('hidden');
    fmLogout.classList.remove('hidden');
    fmUploader.classList.remove('hidden');
    loadFiles();
  } else {
    fmUser.textContent = 'Chưa đăng nhập';
    fmLogin.classList.remove('hidden');
    fmLogout.classList.add('hidden');
    fmUploader.classList.add('hidden');
    fmList.innerHTML = '';
  }
});

fmUpload.onclick = async () => {
  const f = fmFile.files[0];
  if(!f) return alert('Chọn file trước khi upload.');
  if(f.size > 200*1024*1024) return alert('Giới hạn file: 200MB (thử lại với file nhỏ hơn)');

  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth()+1).padStart(2,'0');
  const d = String(now.getDate()).padStart(2,'0');
  const folder = `uploads/${y}/${m}/${d}`;
  const storedName = (Math.random().toString(36).slice(2,10)) + '_' + f.name.replace(/[^a-zA-Z0-9._-]/g,'_');
  const path = `${folder}/${storedName}`;
  const ref = sRef(storage, path);

  fmStatus.textContent = 'Uploading...';
  try {
    await uploadBytes(ref, f);
    const url = await getDownloadURL(ref);
    await addDoc(collection(db,'files'), {
      originalName: f.name,
      storagePath: path,
      url: url,
      size: f.size,
      mime: f.type,
      uploader: auth.currentUser ? auth.currentUser.email : null,
      createdAt: new Date()
    });
    fmStatus.textContent = 'Upload thành công';
    fmFile.value = '';
    loadFiles();
  } catch(err){
    console.error(err);
    fmStatus.textContent = 'Lỗi: ' + err.message;
  }
};

async function loadFiles(){
  fmList.innerHTML = 'Đang tải...';
  try {
    const q = query(collection(db,'files'), orderBy('createdAt','desc'));
    const snaps = await getDocs(q);
    if(snaps.empty){ fmList.innerHTML = '<i>Chưa có file</i>'; return; }
    fmList.innerHTML = '';
    snaps.forEach(docSnap=>{
      const d = docSnap.data();
      const row = document.createElement('div');
      row.className = 'file-row';
      const left = document.createElement('div');
      left.innerHTML = `<a href="${d.url}" target="_blank">${d.originalName}</a><div class="muted">${(d.size ? (d.size/1024).toFixed(1)+' KB':'')}</div>`;
      const right = document.createElement('div');
      const delBtn = document.createElement('button');
      delBtn.textContent = 'Xóa'; delBtn.className='danger';
      delBtn.onclick = async () => {
        if(!confirm('Xóa file này?')) return;
        try{
          // delete storage object
          await deleteObject(sRef(storage, d.storagePath));
        }catch(e){
          console.warn('Không thể xóa object storage trực tiếp:', e.message);
        }
        try{ await deleteDoc(doc(db,'files',docSnap.id)); }catch(e){ console.warn('Xóa doc fail', e.message); }
        loadFiles();
      };
      right.appendChild(delBtn);
      row.appendChild(left); row.appendChild(right);
      fmList.appendChild(row);
    });
  } catch(err){
    console.error(err);
    fmList.innerHTML = 'Lỗi tải danh sách: ' + err.message;
  }
}
