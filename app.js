// --- Haptic & Audio Feedback (Android & iOS Safe) ---
window.audioCtx = null;

// iOS WebAudio kullanıcı etkileşimi kilidi açma
const unlockAudioContext = () => {
    try {
        if (!window.audioCtx) {
            window.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (window.audioCtx && window.audioCtx.state === 'suspended') {
            window.audioCtx.resume();
        }
    } catch (e) {}
};
window.addEventListener('touchstart', unlockAudioContext, { once: true, passive: true });
window.addEventListener('click', unlockAudioContext, { once: true });

window.triggerFeedback = () => {
    try {
        if ('vibrate' in navigator && typeof navigator.vibrate === 'function') {
            navigator.vibrate(40);
        }
    } catch (e) {}

    try {
        if (!window.audioCtx) {
            window.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (window.audioCtx.state === 'suspended') {
            window.audioCtx.resume();
        }
        const osc = window.audioCtx.createOscillator();
        const gainNode = window.audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1200, window.audioCtx.currentTime);
        gainNode.gain.setValueAtTime(0, window.audioCtx.currentTime);
        gainNode.gain.linearRampToValueAtTime(0.3, window.audioCtx.currentTime + 0.01);
        gainNode.gain.exponentialRampToValueAtTime(0.001, window.audioCtx.currentTime + 0.3);
        osc.connect(gainNode);
        gainNode.connect(window.audioCtx.destination);
        osc.start();
        osc.stop(window.audioCtx.currentTime + 0.35);
    } catch (e) {}
};

// --- PWA Native Kurulum ve Servis Çalışanı (Android & iOS) ---
let deferredInstallPrompt = null;
const isIosDevice = /iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase());
const isStandaloneMode = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

if ('serviceWorker' in navigator) {
    let swReloading = false;
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController || swReloading) return;
        const reloadKey = 'akg_sw_reloaded_v48';
        if (sessionStorage.getItem(reloadKey)) return;
        swReloading = true;
        sessionStorage.setItem(reloadKey, '1');
        window.location.reload();
    });

    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js?v=48.0', { updateViaCache: 'none' })
            .then(reg => {
                // İlk açılışta yeni sürüm varsa hemen kontrol et ve uygula
                reg.update().catch(() => {});
                if (reg.waiting) {
                    reg.waiting.postMessage({ type: 'SKIP_WAITING' });
                }
                reg.onupdatefound = () => {
                    const installingWorker = reg.installing;
                    if (installingWorker) {
                        installingWorker.onstatechange = () => {
                            if (installingWorker.state === 'installed' && navigator.serviceWorker.controller) {
                                console.log('Yeni AKG Bakım sürümü (v48.0) yüklendi, güncelleniyor...');
                                installingWorker.postMessage({ type: 'SKIP_WAITING' });
                            }
                        };
                    }
                };
            })
            .catch(console.error);
    });
}

// Android Chrome / Edge / Samsung Internet için Yükleme Olayı
window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    const btn = document.getElementById('navBtnInstall');
    if (btn && !isStandaloneMode) {
        btn.classList.remove('hidden');
    }
});

// Kurulum Tamamlandığında Butonu Gizle
window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    const btn = document.getElementById('navBtnInstall');
    if (btn) btn.classList.add('hidden');
    console.log('AKG Bakım başarıyla yüklendi.');
});

// Sayfa Yüklendiğinde Kontroller
document.addEventListener('DOMContentLoaded', () => {
    const installBtn = document.getElementById('navBtnInstall');
    if (installBtn) {
        if (isStandaloneMode) {
            installBtn.classList.add('hidden');
        } else if (isIosDevice) {
            installBtn.classList.remove('hidden');
        }
    }
});

// Kullanıcı "Uygulamayı Kur" Butonuna Bastığında
window.handlePWAInstall = async () => {
    window.triggerFeedback();
    if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice.outcome === 'accepted') {
            const btn = document.getElementById('navBtnInstall');
            if (btn) btn.classList.add('hidden');
        }
        deferredInstallPrompt = null;
    } else {
        const modal = document.getElementById('iosInstallModal');
        if (modal) {
            modal.classList.remove('hidden');
        }
    }
};

// Ana sayfaya dönüldüğünde admin yetkisini otomatik olarak sıfırla (Çıkış Yap)
sessionStorage.removeItem('isAdmin');

const escapeHtml = (str) => {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
};

// Firebase Configuration
const firebaseConfig = {
  apiKey: "AIzaSyAEqLYUevIJCcLrJa-05MXx5ik-QFouq9o",
  authDomain: "arizabildirim-89dfa.firebaseapp.com",
  projectId: "arizabildirim-89dfa",
  storageBucket: "arizabildirim-89dfa.firebasestorage.app",
  messagingSenderId: "106785239667",
  appId: "1:106785239667:web:ab131b6a11d8133a537006"
};

// Initialize Firebase
if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}

const db = firebase.firestore();

// Android Chrome / PWA ortamlarında Firestore WebChannel takılmasını önle
const isAndroidDevice = /android/i.test(window.navigator.userAgent || '');
try {
    if (isAndroidDevice) {
        db.settings({ experimentalForceLongPolling: true });
    } else {
        db.settings({ experimentalAutoDetectLongPolling: true });
    }
} catch (settingsErr) {
    console.warn("Firestore ayar uyarısı:", settingsErr);
}

// Çevrimdışı (Offline) Desteği
db.enablePersistence({ synchronizeTabs: true })
  .catch(function(err) {
      if (err.code == 'failed-precondition') {
          console.warn("Çoklu sekme açık, offline mod tek sekmede çalışır.");
      } else if (err.code == 'unimplemented') {
          console.warn("Tarayıcı offline modu desteklemiyor.");
      }
  });
const storage = firebase.storage();

// Admin Panelinden Ayarları (Listeleri) Çekip Dropdown'ları Doldur
const settingsRef = db.collection('ayarlar');

// Mesajlaşma ve bildirimler için operatör ve mail ayarlarını önbellekte canlı tut
let cachedOperatorsList = ['Admin'];
let cachedAdminEmailData = null;

settingsRef.doc('operators').onSnapshot(doc => {
    if (doc.exists && Array.isArray(doc.data().list)) {
        const list = [...doc.data().list];
        if (!list.includes('Admin')) list.push('Admin');
        cachedOperatorsList = list;
    }
}, () => {});

settingsRef.doc('adminEmail').onSnapshot(doc => {
    if (doc.exists) {
        cachedAdminEmailData = doc.data();
    }
}, () => {});
const dropdownMap = {
    'departments': 'costCenter',
    // 'machines': 'machine', -> Makineler bölüme göre dinamik gelecek
    'shifts': 'shift',
    'jobTypes': 'jobType'
};

// Maliyet Merkezi -> Makine Dinamik İlişkisi
let currentDepartmentsList = [];
let currentMachineMap = {};
const costCenterSelect = document.getElementById('costCenter');
const machineSelect = document.getElementById('machine');

const normalizeLookupKey = (str) => String(str || '').trim().replace(/\s+/g, ' ').toUpperCase();

function getMachinesForDepartment(selectedDept) {
    if (!selectedDept || !currentMachineMap) return [];
    if (Array.isArray(currentMachineMap[selectedDept])) {
        return currentMachineMap[selectedDept];
    }
    const targetNorm = normalizeLookupKey(selectedDept);
    for (const key of Object.keys(currentMachineMap)) {
        if (normalizeLookupKey(key) === targetNorm && Array.isArray(currentMachineMap[key])) {
            return currentMachineMap[key];
        }
    }
    return [];
}

function populateMachinesForDepartment(selectedDept) {
    if (!machineSelect) return;
    const prevValue = machineSelect.value;

    if (!selectedDept) {
        machineSelect.innerHTML = '<option value="">Önce Bölüm Seçiniz...</option>';
        machineSelect.dispatchEvent(new Event('optionsUpdated'));
        return;
    }

    const machList = [...getMachinesForDepartment(selectedDept)];
    if (machList.length > 0) {
        machineSelect.innerHTML = '<option value="">Makine Seçiniz...</option>';
        machList.sort((a, b) => String(a).localeCompare(String(b), 'tr')).forEach(mach => {
            const opt = document.createElement('option');
            opt.value = mach;
            opt.textContent = mach;
            machineSelect.appendChild(opt);
        });
        if (prevValue && machList.includes(prevValue)) {
            machineSelect.value = prevValue;
        }
    } else {
        machineSelect.innerHTML = '<option value="">Bu bölümde kayıtlı makine bulunamadı</option>';
    }
    machineSelect.dispatchEvent(new Event('optionsUpdated'));
}

function applyDepartmentsList(list) {
    if (!costCenterSelect || !Array.isArray(list) || list.length === 0) return;
    currentDepartmentsList = [...list];
    const prevValue = costCenterSelect.value;

    costCenterSelect.innerHTML = '<option value="">Seçiniz...</option>';
    [...list].sort((a, b) => String(a).localeCompare(String(b), 'tr')).forEach(item => {
        const opt = document.createElement('option');
        opt.value = item;
        opt.textContent = item;
        costCenterSelect.appendChild(opt);
    });

    if (prevValue) {
        const exactMatch = list.find(d => d === prevValue) || list.find(d => normalizeLookupKey(d) === normalizeLookupKey(prevValue));
        if (exactMatch) {
            costCenterSelect.value = exactMatch;
        }
    }

    costCenterSelect.dispatchEvent(new Event('optionsUpdated'));
    if (costCenterSelect.value) {
        populateMachinesForDepartment(costCenterSelect.value);
    }
}

function applyMachineMap(mapData) {
    if (!mapData || typeof mapData !== 'object') return;
    currentMachineMap = { ...mapData };
    if (costCenterSelect && costCenterSelect.value) {
        populateMachinesForDepartment(costCenterSelect.value);
    }
}

// Canlı Google Sheets senkronizasyon durumu (eski önbelleğin yeni veriyi ezmesini engeller)
let hasLiveSheetData = false;
let isSheetSyncing = false;
let lastSheetSyncTime = 0;

function applySimpleDropdownList(selectId, list) {
    const selectEl = document.getElementById(selectId);
    if (!selectEl) return;
    const prevVal = selectEl.value;
    selectEl.innerHTML = '<option value="">Seçiniz...</option>';
    if (Array.isArray(list) && list.length > 0) {
        [...list].sort((a, b) => String(a).localeCompare(String(b), 'tr')).forEach(item => {
            const opt = document.createElement('option');
            opt.value = item;
            opt.textContent = item;
            selectEl.appendChild(opt);
        });
    } else if (selectId === 'shift') {
        ['1.VARDİYA 00:00 //08:00', '2.VARDİYA 08:00 //16:00', '3.VARDİYA 16:00 //24:00'].forEach(item => {
            const opt = document.createElement('option');
            opt.value = item;
            opt.textContent = item;
            selectEl.appendChild(opt);
        });
    } else if (selectId === 'jobType') {
        ['MEKANİK ARIZA', 'ELEKTRİK ARIZA', 'PLANLI BAKIM KODU', 'İŞ GÜVENLİĞİ !!!', 'TEKRAR EDEN ARIZA   !!!!'].forEach(item => {
            const opt = document.createElement('option');
            opt.value = item;
            opt.textContent = item;
            selectEl.appendChild(opt);
        });
    }
    if (prevVal) {
        selectEl.value = prevVal;
    }
    selectEl.dispatchEvent(new Event('optionsUpdated'));
    if (selectId === 'shift' && window.applyAutoDetectedShift) {
        window.applyAutoDetectedShift();
    }
}

// Bağımsız listeleri veritabanından canlı dinle
Object.keys(dropdownMap).forEach(cat => {
    settingsRef.doc(cat).onSnapshot(doc => {
        if (!doc.exists) return;
        // Canlı tablo zaten okunduysa eski cihaz önbelleğinin listeyi geri almasını engelle
        if (hasLiveSheetData && (isSheetSyncing || (doc.metadata && doc.metadata.fromCache))) return;
        const list = doc.data().list || [];

        if (cat === 'departments') {
            if (list.length > 0) applyDepartmentsList(list);
            return;
        }
        applySimpleDropdownList(dropdownMap[cat], list);
    });
});

// Eşleştirme haritasını veritabanından canlı dinle ve açık makine listesini anında güncelle
settingsRef.doc('machineMap').onSnapshot(doc => {
    if (!doc.exists) return;
    if (hasLiveSheetData && (isSheetSyncing || (doc.metadata && doc.metadata.fromCache))) return;
    applyMachineMap(doc.data());
});

// Bölüm seçildiğinde makineleri güncelle
if (costCenterSelect) {
    costCenterSelect.addEventListener('change', (e) => {
        populateMachinesForDepartment(e.target.value);
    });
}

// İş Türü dropdown değiştiğinde hızlı butonları senkronize et
const jobTypeSelect = document.getElementById('jobType');
if (jobTypeSelect) {
    jobTypeSelect.addEventListener('change', (e) => {
        const val = e.target.value;
        if (!val) return;
        const normalize = str => (str || '').replace(/[!\s]/g, '').toLowerCase("tr-TR");
        const valNorm = normalize(val);
        document.querySelectorAll('.job-quick-card').forEach(c => {
            const cardVal = c.dataset.jobType || c.innerText || '';
            const cNorm = normalize(cardVal);
            const isMatch = cNorm.includes(valNorm) || valNorm.includes(cNorm);
            c.classList.toggle('selected', isMatch);
        });
    });
}

// FotoÄŸraf SÄ±kÄ±ÅŸtÄ±rma Fonksiyonu (5MB dosyayÄ± 200KB'a dÃ¼ÅŸÃ¼rÃ¼r)
async function compressImage(file, maxWidth = 1024) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = event => {
            const img = new Image();
            img.src = event.target.result;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;
                if (width > maxWidth) {
                    height = Math.round((height * maxWidth) / width);
                    width = maxWidth;
                }
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);
                
                // %80 kalite ile JPEG olarak sÄ±kÄ±ÅŸtÄ±r
                canvas.toBlob(blob => {
                    resolve(blob);
                }, 'image/jpeg', 0.8);
            };
            img.onerror = error => reject(error);
        };
        reader.onerror = error => reject(error);
    });
}

const form = document.getElementById('faultForm');
const submitBtn = document.getElementById('submitBtn');

// Yeni Gönderim Modalı Elementleri
const submissionModal = document.getElementById('submissionModal');
const loadingState = document.getElementById('loadingState');
const successState = document.getElementById('successState');
const loadingSubText = document.getElementById('loadingSubText');
const closeCountdown = document.getElementById('closeCountdown');
let closeCountdownTimer = null;
let isFaultSubmitting = false;

window.submitFaultForm = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (isFaultSubmitting) {
        console.warn("Is istegi zaten gonderiliyor; yinelenen gonderim engellendi.");
        return;
    }
    window.triggerFeedback();

    // 1. Tüm adımları doğrula
    for (let step = 1; step <= 6; step++) {
        if (!validateStep(step)) {
            window.closeSummaryOverlay();
            window.goToStep(step);
            return;
        }
    }

    // Dogrulama tamamlandi. Ikinci gonderimi engelle.
    isFaultSubmitting = true;
    if (submitBtn) submitBtn.disabled = true;
    const overlaySubmitBtn = document.getElementById('submitBtnOverlay');
    if (overlaySubmitBtn) overlaySubmitBtn.disabled = true;

    // Özet ekranını kapat
    const overlay = document.getElementById('summaryOverlay');
    if (overlay) overlay.classList.add('hidden');

    // Yükleniyor ekranını aç
    if (submissionModal) submissionModal.classList.remove('hidden');
    if (loadingState) loadingState.classList.remove('hidden');
    if (successState) successState.classList.add('hidden');
    if (loadingSubText) loadingSubText.innerText = "Sistemle bağlantı kuruluyor...";

    try {
        // V6 Android optimizasyonu: once kaydi benzersiz belge kimligiyle olustur.
        // Fotograf yukleme, kaydin ekranda basarili gorunmesini bekletmez.
        const cameraFile = document.getElementById('cameraInput') ? document.getElementById('cameraInput').files[0] : null;
        const folderFile = document.getElementById('fileInput') ? document.getElementById('fileInput').files[0] : null;
        const photoFile = cameraFile || folderFile;

        if (loadingSubText) loadingSubText.innerText = "Talebiniz kaydediliyor...";

        const faultData = {
            userName: document.getElementById('userName').value,
            costCenter: document.getElementById('costCenter').value,
            machine: document.getElementById('machine').value,
            shift: document.getElementById('shift').value,
            jobType: document.getElementById('jobType').value,
            description: document.getElementById('description').value,
            photoUrl: "",
            photoUploadStatus: photoFile ? 'Bekliyor' : 'Yok',
            status: 'Açık',
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            resolvedData: null
        };

        const faultRef = db.collection("arizalar").doc();
        const writePromise = faultRef.set(faultData);
        const writeResult = await Promise.race([
            writePromise.then(() => 'saved'),
            new Promise(resolve => setTimeout(() => resolve('queued'), 6500))
        ]);

        if (writeResult === 'queued' && loadingSubText) {
            loadingSubText.innerText = "Bağlantı yavaş. Talebiniz gönderim sırasına alındı.";
        }

        // Yazma islemi zaman asimina ugrasa bile ayni belge kimligi kullanilir;
        // yeniden kayit/ikiz is istegi olusmaz.
        writePromise.catch(error => {
            console.error("Arka plan kayıt hatası:", error);
        });

        if (photoFile) {
            (async () => {
                try {
                    await writePromise;
                    const compressedBlob = await compressImage(photoFile, 960);
                    const storageRef = storage.ref('ariza_fotolari/' + faultRef.id + '.jpg');
                    await storageRef.put(compressedBlob);
                    const photoUrl = await storageRef.getDownloadURL();
                    await faultRef.update({
                        photoUrl,
                        photoUploadStatus: 'Tamamlandı'
                    });
                } catch (photoError) {
                    console.error("Arka plan fotoğraf yükleme hatası:", photoError);
                    try {
                        await faultRef.set({ photoUploadStatus: 'Hata' }, { merge: true });
                    } catch (_) {}
                }
            })();
        }

        // Gönderim Başarılı -> Kısa onay ekranı göster ve otomatik olarak başa dön
        if (loadingState) loadingState.classList.add('hidden');
        if (successState) successState.classList.remove('hidden');

        // Formu Arka Planda Sıfırla
        if (form) form.reset();
        window.resetStepper();
        
        // 3 Saniye sonra otomatik olarak başa (1. adıma) dön — kapatma prosedürü iptal
        let secondsLeft = 3;
        if (closeCountdown) closeCountdown.innerText = secondsLeft;
        
        clearInterval(closeCountdownTimer);
        closeCountdownTimer = setInterval(() => {
            secondsLeft--;
            if (closeCountdown) closeCountdown.innerText = Math.max(0, secondsLeft);
            if (secondsLeft <= 0) {
                clearInterval(closeCountdownTimer);
                window.startNewForm();
            }
        }, 1000);

        // Yeni Arıza Bildirimini Arka Planda (Kullanıcıyı Bekletmeden) Mail At
        (async () => {
            try {
                let mailData = cachedAdminEmailData;
                if (!mailData) {
                    const mailDoc = await Promise.race([
                        db.collection('ayarlar').doc('adminEmail').get(),
                        new Promise(resolve => setTimeout(() => resolve(null), 4000))
                    ]);
                    if (mailDoc && mailDoc.exists) {
                        mailData = mailDoc.data();
                        cachedAdminEmailData = mailData;
                    }
                }
                if (mailData && mailData.key && mailData.faultMailEnabled !== false) {
                    const accessKey = mailData.key;
                    const dashboardLink = window.location.href.replace('index.html', '') + 'index.html';
                    const targetEmail = mailData.targetEmail || "";
                    
                    // Gönderen Adı (From Name): İŞ TÜRÜ (Örn: MEKANİK ARIZA, PLANLI BAKIM KODU, ELEKTRİK ARIZA)
                    const fromName = (faultData.jobType || "ARIZA BİLDİRİMİ").toUpperCase().trim();
                    
                    // E-Posta Konusu (Subject): MAKİNE ADI (Örn: Kaynak kabinleri, Maiko testere, Soco testere)
                    const emailSubject = (faultData.machine || "Arıza Bildirimi").trim();
                    
                    // E-Posta Önizleme ve İçerik: Doğrudan Açıklama ve Bildiren Operatör bilgisiyle başlar
                    const emailMessage = `${faultData.description || ""}\n\nBildiren: ${faultData.userName || "-"}\nVardiya: ${faultData.shift || "-"}\nBölüm: ${faultData.costCenter || "-"}\nMakine: ${faultData.machine || "-"}\nİş Türü: ${faultData.jobType || "-"}\nSistem Linki: ${dashboardLink}`;

                    const payload = {
                        type: 'fault',
                        targetEmail: targetEmail,
                        subject: emailSubject,
                        from_name: fromName,
                        description: faultData.description || "",
                        userName: faultData.userName || "",
                        shift: faultData.shift || "",
                        machine: faultData.machine || "",
                        costCenter: faultData.costCenter || "",
                        jobType: faultData.jobType || "",
                        message: emailMessage,
                        link: dashboardLink
                    };

                    if (accessKey.startsWith("http")) {
                        // Google Apps Script veya Harici Webhook
                        try {
                            await fetch(accessKey, {
                                method: 'POST',
                                mode: 'no-cors',
                                keepalive: true,
                                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                                body: JSON.stringify(payload)
                            });
                            console.log("Webhook/Google Apps Script bildirimi gönderildi.");
                        } catch (webhookErr) {
                            console.warn("Webhook gönderim uyarısı:", webhookErr);
                        }
                    } else {
                        // Web3Forms API
                        try {
                            const w3fRes = await fetch('https://api.web3forms.com/submit', {
                                method: 'POST',
                                keepalive: true,
                                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                                body: JSON.stringify({
                                    access_key: accessKey,
                                    subject: emailSubject,
                                    from_name: fromName,
                                    message: emailMessage,
                                    "Açıklama": faultData.description || "",
                                    "Bildiren Personel": faultData.userName || "",
                                    "Çalışılan Vardiya": faultData.shift || "",
                                    "Bölüm": faultData.costCenter || "",
                                    "Makine": faultData.machine || "",
                                    "İş Türü": faultData.jobType || "",
                                    "Sisteme Giriş Linki": dashboardLink
                                })
                            });
                            console.log("Web3Forms bildirimi durumu:", w3fRes.status);
                        } catch (w3fErr) {
                            console.warn("Web3Forms gönderim uyarısı:", w3fErr);
                        }
                    }
                }
            } catch(e) { console.warn("Mail bildirim arka plan hatası:", e); }
        })();

    } catch (error) {
        console.error("Hata: ", error);
        alert("Gönderim sırasında bir hata oluştu: " + error.message);
        if (submissionModal) submissionModal.classList.add('hidden');
        isFaultSubmitting = false;
        if (submitBtn) submitBtn.disabled = false;
        const overlaySubmitBtn = document.getElementById('submitBtnOverlay');
        if (overlaySubmitBtn) overlaySubmitBtn.disabled = false;
    }
};

if (form) {
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        window.submitFaultForm(e);
    });
}

// Modal İçi Butonların Fonksiyonları
window.startNewForm = () => {
    isFaultSubmitting = false;
    if (submitBtn) submitBtn.disabled = false;
    const overlaySubmitBtn = document.getElementById('submitBtnOverlay');
    if (overlaySubmitBtn) overlaySubmitBtn.disabled = false;
    clearInterval(closeCountdownTimer);
    if (submissionModal) submissionModal.classList.add('hidden');
    window.resetStepper();
    window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.closeSystem = () => {
    // Kapatma prosedürü iptal edildi; doğrudan başa dön
    window.startNewForm();
};

// Doldurulan form alanlarÄ±nÄ±n (input, select, textarea) yanÄ±p sÃ¶nmesi iÃ§in dinleyici
document.addEventListener('DOMContentLoaded', () => {
    const inputs = document.querySelectorAll('input, select, textarea');
    
    const checkFilled = (el) => {
        if (el.value && el.value.trim() !== '') {
            el.classList.add('input-filled');
        } else {
            el.classList.remove('input-filled');
        }
    };

    inputs.forEach(el => {
        el.addEventListener('input', () => checkFilled(el));
        el.addEventListener('change', () => checkFilled(el));
        // Sayfa yÃ¼klendiÄŸinde mevcut dolularÄ± da kontrol et (Ã–rn: tarayÄ±cÄ± otomatik doldurduysa)
        checkFilled(el);
    });

    // AÃ§Ä±lÄ±r Listeler (Select) iÃ§in Otomatik Ä°lerleme (Auto-Advance)
    document.querySelectorAll('select').forEach(select => {
        select.addEventListener('change', (e) => {
            if (!e.target.value) return; // EÄŸer 'SeÃ§iniz' boÅŸ kalÄ±rsa iÅŸlem yapma
            
            const stepContainer = e.target.closest('.card-step');
            if (!stepContainer) return;
            
            const stepNum = parseInt(stepContainer.id.replace('step', ''));
            const stepInputs = Array.from(stepContainer.querySelectorAll('input:not([type="hidden"]), select, textarea'));
            const currentIndex = stepInputs.indexOf(e.target);
            
            if (currentIndex >= 0 && currentIndex < stepInputs.length - 1) {
                // AynÄ± adÄ±mda sÄ±radaki giriÅŸ alanÄ±na geÃ§ (Ã–rn: BÃ¶lÃ¼m seÃ§ilince Makine'ye odaklan)
                setTimeout(() => {
                    stepInputs[currentIndex + 1].focus();
                }, 100);
            } else {
                // Bu adÄ±mdaki son liste seÃ§ildi, doÄŸrudan bir sonraki adÄ±ma (merdivene) atla
                setTimeout(() => {
                    window.nextStep(stepNum);
                }, 250);
            }
        });
    });

    // FotoÄŸraf ModalÄ± ve SeÃ§im Ä°ÅŸlemleri
    const openPhotoModalBtn = document.getElementById('openPhotoModalBtn');
    const photoSelectionModal = document.getElementById('photoSelectionModal');
    const cameraInput = document.getElementById('cameraInput');
    const fileInput = document.getElementById('fileInput');
    const photoCompactText = document.getElementById('photoCompactText');

    if (openPhotoModalBtn && photoSelectionModal) {
        openPhotoModalBtn.addEventListener('click', () => {
            photoSelectionModal.classList.remove('hidden');
        });

        const handlePhotoSelection = (e, otherInput) => {
            if (e.target.files && e.target.files.length > 0) {
                // DiÄŸer input'u temizle (Ã§akÄ±ÅŸmayÄ± Ã¶nlemek iÃ§in)
                otherInput.value = "";
                
                const fileName = e.target.files[0].name;
                photoCompactText.innerText = "âœ… " + fileName;
                openPhotoModalBtn.style.background = "rgba(16, 185, 129, 0.1)";
                openPhotoModalBtn.style.borderColor = "var(--success)";
                openPhotoModalBtn.style.color = "var(--success)";
                
                // SeÃ§im yapÄ±ldÄ±ktan sonra modalÄ± kapat
                setTimeout(() => {
                    photoSelectionModal.classList.add('hidden');
                }, 300);
            }
        };

        if (cameraInput && fileInput) {
            cameraInput.addEventListener('change', (e) => handlePhotoSelection(e, fileInput));
            fileInput.addEventListener('change', (e) => handlePhotoSelection(e, cameraInput));
        }
    }
});
// ==========================================================================
// AKILLI BAKIM SİSTEM YARDIMCISI (USTA ROBOT) & DİNAMİK VARDİYA MANTIĞI
// ==========================================================================

window.getCalculatedShiftInfo = function() {
    const now = new Date();
    const hour = now.getHours();
    const minute = now.getMinutes();
    const timeStr = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
    
    let shiftNum = 1;
    let shiftName = "1.VARDİYA 00:00 //08:00";
    if (hour >= 0 && hour < 8) {
        shiftNum = 1;
        shiftName = "1.VARDİYA 00:00 //08:00";
    } else if (hour >= 8 && hour < 16) {
        shiftNum = 2;
        shiftName = "2.VARDİYA 08:00 //16:00";
    } else {
        shiftNum = 3;
        shiftName = "3.VARDİYA 16:00 //24:00";
    }
    return { shiftNum, shiftName, timeStr };
};

window.applyAutoDetectedShift = function() {
    const shiftSelect = document.getElementById('shift');
    if (!shiftSelect) return;
    const { shiftNum, shiftName, timeStr } = window.getCalculatedShiftInfo();

    const bannerText = document.getElementById('autoShiftDetectedText');
    if (bannerText) {
        bannerText.innerHTML = `Şu anki saat <strong>${timeStr}</strong> · Tespit Edilen: <strong>${shiftName}</strong>`;
    }

    if (shiftSelect.options.length <= 1) {
        shiftSelect.innerHTML = `
            <option value="">Seçiniz...</option>
            <option value="1.VARDİYA 00:00 //08:00">1.VARDİYA 00:00 //08:00</option>
            <option value="2.VARDİYA 08:00 //16:00">2.VARDİYA 08:00 //16:00</option>
            <option value="3.VARDİYA 16:00 //24:00">3.VARDİYA 16:00 //24:00</option>
        `;
    }

    let foundIndex = -1;
    for (let i = 0; i < shiftSelect.options.length; i++) {
        const text = shiftSelect.options[i].text.toLowerCase("tr-TR");
        const val = shiftSelect.options[i].value.toLowerCase("tr-TR");
        if (
            (shiftNum === 1 && (text.includes('1.') || text.includes('00:00') || text.includes('//08:00') || text.includes('// 08:00') || val.includes('1.') || val.includes('00:00'))) ||
            (shiftNum === 2 && (text.includes('2.') || text.includes('08:00') || text.includes('//16:00') || text.includes('// 16:00') || val.includes('2.') || val.includes('08:00'))) ||
            (shiftNum === 3 && (text.includes('3.') || text.includes('16:00') || text.includes('//24:00') || text.includes('// 24:00') || text.includes('24:00') || val.includes('3.') || val.includes('16:00')))
        ) {
            foundIndex = i;
            break;
        }
    }

    if (foundIndex >= 0) {
        shiftSelect.selectedIndex = foundIndex;
    }

    document.querySelectorAll('.shift-quick-btn').forEach(btn => {
        btn.classList.toggle('active', parseInt(btn.dataset.shift) === shiftNum);
    });

    const shiftWrapper = shiftSelect.nextElementSibling;
    if (shiftWrapper && shiftWrapper.classList.contains('custom-select-wrapper')) {
        shiftWrapper.querySelectorAll('.custom-select-item').forEach(item => {
            const txt = item.innerText.toLowerCase("tr-TR");
            const isMatch = (shiftNum === 1 && (txt.includes('1.') || txt.includes('00:00') || txt.includes('//08:00') || txt.includes('// 08:00'))) ||
                            (shiftNum === 2 && (txt.includes('2.') || txt.includes('08:00') || txt.includes('//16:00') || txt.includes('// 16:00'))) ||
                            (shiftNum === 3 && (txt.includes('3.') || txt.includes('16:00') || txt.includes('//24:00') || txt.includes('// 24:00')));
            item.classList.toggle('selected', isMatch);
        });
    }
};

window.selectShiftPreset = function(num) {
    if (window.triggerFeedback) window.triggerFeedback();
    const shiftSelect = document.getElementById('shift');
    if (!shiftSelect) return;

    for (let i = 0; i < shiftSelect.options.length; i++) {
        const text = shiftSelect.options[i].text.toLowerCase("tr-TR");
        const val = shiftSelect.options[i].value.toLowerCase("tr-TR");
        if (
            (num === 1 && (text.includes('1.') || text.includes('00:00') || text.includes('//08:00') || text.includes('// 08:00') || val.includes('1.') || val.includes('00:00'))) ||
            (num === 2 && (text.includes('2.') || text.includes('08:00') || text.includes('//16:00') || text.includes('// 16:00') || val.includes('2.') || val.includes('08:00'))) ||
            (num === 3 && (text.includes('3.') || text.includes('16:00') || text.includes('//24:00') || text.includes('// 24:00') || text.includes('24:00') || val.includes('3.') || val.includes('16:00')))
        ) {
            shiftSelect.selectedIndex = i;
            shiftSelect.dispatchEvent(new Event('change'));
            break;
        }
    }

    document.querySelectorAll('.shift-quick-btn').forEach(btn => {
        btn.classList.toggle('active', parseInt(btn.dataset.shift) === num);
    });

    const shiftWrapper = shiftSelect.nextElementSibling;
    if (shiftWrapper && shiftWrapper.classList.contains('custom-select-wrapper')) {
        shiftWrapper.querySelectorAll('.custom-select-item').forEach(item => {
            const txt = item.innerText.toLowerCase("tr-TR");
            const isMatch = (num === 1 && (txt.includes('1.') || txt.includes('00:00') || txt.includes('//08:00') || txt.includes('// 08:00'))) ||
                            (num === 2 && (txt.includes('2.') || txt.includes('08:00') || txt.includes('//16:00') || txt.includes('// 16:00'))) ||
                            (num === 3 && (txt.includes('3.') || txt.includes('16:00') || txt.includes('//24:00') || txt.includes('// 24:00')));
            item.classList.toggle('selected', isMatch);
        });
    }

    const name = document.getElementById('userName')?.value.trim();
    const nameSpan = name ? `<span class="asst-user-name">${escapeHtml(name)}</span>, ` : '';
    window.animateAssistantReaction(`${nameSpan}<span class="asst-dynamic-val">${num}. Vardiya</span> seçildi! 👍`);
    setTimeout(() => {
        window.nextStep(4);
    }, 280);
};

window.selectJobTypePreset = function(typeKeyword) {
    if (window.triggerFeedback) window.triggerFeedback();
    const jtSelect = document.getElementById('jobType');
    if (!jtSelect) return;

    const normalize = str => (str || '').replace(/[!\s]/g, '').toLowerCase("tr-TR");
    const targetNorm = normalize(typeKeyword);

    let matched = false;
    for (let i = 0; i < jtSelect.options.length; i++) {
        const optValNorm = normalize(jtSelect.options[i].value);
        const optTextNorm = normalize(jtSelect.options[i].text);
        if (optValNorm === targetNorm || optTextNorm === targetNorm || optValNorm.includes(targetNorm) || optTextNorm.includes(targetNorm)) {
            jtSelect.selectedIndex = i;
            jtSelect.value = jtSelect.options[i].value;
            jtSelect.dispatchEvent(new Event('change'));
            matched = true;
            break;
        }
    }

    if (!matched) {
        const opt = document.createElement('option');
        opt.value = typeKeyword;
        opt.textContent = typeKeyword;
        opt.selected = true;
        jtSelect.appendChild(opt);
        jtSelect.value = opt.value;
        jtSelect.dispatchEvent(new Event('change'));
    }

    // Hızlı seçim kartlarının aktiflik durumunu güncelle
    document.querySelectorAll('.job-quick-card').forEach(c => {
        const cardVal = c.dataset.jobType || c.innerText || '';
        const cNorm = normalize(cardVal);
        const isMatch = cNorm.includes(targetNorm) || targetNorm.includes(cNorm);
        c.classList.toggle('selected', isMatch);
    });

    const jtWrapper = jtSelect.nextElementSibling;
    if (jtWrapper && jtWrapper.classList.contains('custom-select-wrapper')) {
        jtWrapper.querySelectorAll('.custom-select-item').forEach(item => {
            const txt = normalize(item.innerText);
            item.classList.toggle('selected', txt.includes(targetNorm) || targetNorm.includes(txt));
        });
    }

    const name = document.getElementById('userName')?.value.trim();
    const nameSpan = name ? `<span class="asst-user-name">${escapeHtml(name)}</span>, ` : '';
    window.animateAssistantReaction(`${nameSpan}<span class="asst-dynamic-val">${escapeHtml(typeKeyword)}</span> seçildi! ⚙️`);
    setTimeout(() => {
        window.nextStep(5);
    }, 280);
};

window.assistantDialogues = {
    1: {
        tag: "Adım 01/06 · Kimlik",
        text: () => {
            const name = document.getElementById('userName')?.value.trim();
            return name 
                ? `Harika, <span class="asst-user-name">${escapeHtml(name)}</span>! 'İleri' butonuna basarak devam edebilirsiniz.`
                : "Merhaba! 👋 Ben bakım sistemi yardımcı asistanınızım. Lütfen adınızı ve soyadınızı girer misiniz?";
        },
        hint: ""
    },
    2: {
        tag: "Adım 02/06 · Bölüm",
        text: () => {
            const name = document.getElementById('userName')?.value.trim();
            const nameSpan = name ? `<span class="asst-user-name">${escapeHtml(name)}</span>` : '';
            const cc = document.getElementById('costCenter');
            let ccText = (cc && cc.selectedIndex >= 0 && cc.value) ? cc.options[cc.selectedIndex].text.replace(/^[0-9]+-[0-9]+-/, '') : '';
            if (ccText && name) {
                return `Harika ${nameSpan}! <span class="asst-dynamic-val">${escapeHtml(ccText)}</span> bölümü seçildi. 'İleri' butonuna basabilirsiniz.`;
            } else if (name) {
                return `Teşekkürler ${nameSpan}! Problem fabrikanın hangi bölümünde? Bölüm veya biriminizi seçer misiniz?`;
            } else if (ccText) {
                return `<span class="asst-dynamic-val">${escapeHtml(ccText)}</span> bölümü seçildi. 'İleri' butonuna basabilirsiniz.`;
            } else {
                return "Problem fabrikanın hangi bölümünde meydana geldi? Bölüm veya departmanınızı seçer misiniz?";
            }
        },
        hint: "Bölüm seçimi yapıldığında o bölüme ait makineler listelenecektir."
    },
    3: {
        tag: "Adım 03/06 · Makine",
        text: () => {
            const name = document.getElementById('userName')?.value.trim();
            const nameSpan = name ? `<span class="asst-user-name">${escapeHtml(name)}</span>` : '';
            const cc = document.getElementById('costCenter');
            let ccText = (cc && cc.selectedIndex >= 0 && cc.value) ? cc.options[cc.selectedIndex].text.replace(/^[0-9]+-[0-9]+-/, '') : '';
            const mach = document.getElementById('machine');
            let machText = (mach && mach.selectedIndex >= 0 && mach.value) ? mach.options[mach.selectedIndex].text : '';
            if (machText && name) {
                return `Harika ${nameSpan}, <span class="asst-dynamic-val">${escapeHtml(machText)}</span> seçildi. 'İleri' butonuna basarak vardiya adımına geçebilirsiniz.`;
            } else if (machText) {
                return `<span class="asst-dynamic-val">${escapeHtml(machText)}</span> seçildi. 'İleri' butonuna basarak vardiya adımına geçebilirsiniz.`;
            } else if (ccText && name) {
                return `Harika ${nameSpan}, <span class="asst-dynamic-val">${escapeHtml(ccText)}</span> bölümü için lütfen arızalı makineyi seçer misiniz?`;
            } else if (name) {
                return `Sayın ${nameSpan}, lütfen arızalı veya bakım gereken makineyi seçer misiniz?`;
            } else {
                return "Arızalı veya bakım isteyen makine veya birimi seçer misiniz?";
            }
        },
        hint: "Tesis bünyesinde tanımlı aktif makine envanteri arasından seçim yapabilirsiniz."
    },
    4: {
        tag: "Adım 04/06 · Vardiya",
        text: () => {
            const name = document.getElementById('userName')?.value.trim();
            const nameSpan = name ? `<span class="asst-user-name">${escapeHtml(name)}</span>` : 'Personel';
            const shiftInfo = window.getCalculatedShiftInfo();
            const sh = document.getElementById('shift');
            let shiftText = (sh && sh.selectedIndex >= 0 && sh.value) ? sh.options[sh.selectedIndex].text : shiftInfo.shiftName;
            return `Sayın ${nameSpan}, çalışma saatine göre (<span class="asst-dynamic-val">${escapeHtml(shiftInfo.timeStr)}</span>) vardiyanızı otomatik olarak <span class="asst-dynamic-val">${escapeHtml(shiftText)}</span> belirledim. Kontrol edip 'İleri' butonuna basabilirsiniz.`;
        },
        hint: "Zamanında müdahale planlaması ve teknisyen yönlendirmesi için vardiya saati otomatik seçilir."
    },
    5: {
        tag: "Adım 05/06 · İş Türü",
        text: () => {
            const name = document.getElementById('userName')?.value.trim();
            const nameSpan = name ? `<span class="asst-user-name">${escapeHtml(name)}</span>` : 'Personel';
            const jt = document.getElementById('jobType');
            let jtText = (jt && jt.selectedIndex >= 0 && jt.value) ? jt.options[jt.selectedIndex].text : '';
            if (jtText) {
                return `İş türü olarak <span class="asst-dynamic-val">${escapeHtml(jtText)}</span> seçildi, Sayın ${nameSpan}. 'İleri' butonuna basarak açıklama adımına geçebilirsiniz.`;
            }
            return `Sayın ${nameSpan}, arıza veya iş türünü hızlı butonlardan veya listeden seçer misiniz?`;
        },
        hint: "Sistem filtreleriyle tam uyumlu: MEKANİK ARIZA, ELEKTRİK ARIZA, PLANLI BAKIM KODU vb."
    },
    6: {
        tag: "Adım 06/06 · Açıklama",
        text: () => {
            const name = document.getElementById('userName')?.value.trim();
            const nameSpan = name ? `<span class="asst-user-name">${escapeHtml(name)}</span>` : '';
            return name 
                ? `Neredeyse tamamladık, Sayın ${nameSpan}! Arızayı veya talebinizi kısaca açıklar mısınız? Sorun nasıl başladı?`
                : "Neredeyse tamamladık! Arızayı veya talebinizi kısaca açıklar mısınız? Sorun nasıl başladı?";
        },
        hint: "Belirtiler, sesler veya parçalar hakkında detay vermeniz bakım ekibinin daha hızlı çözüm üretmesini sağlar."
    },
    7: {
        tag: "Özet ve Onay",
        text: () => {
            const name = document.getElementById('userName')?.value.trim();
            const nameSpan = name ? `<span class="asst-user-name">${escapeHtml(name)}</span>` : '';
            return name 
                ? `Harika bir bildirim hazırladınız, Sayın ${nameSpan}! Bilgilerinizi kontrol edip 'Bakım Talebini İlet' butonuna basabilirsiniz.`
                : "Harika bir bildirim hazırladınız! Bilgilerinizi kontrol edip 'Bakım Talebini İlet' butonuna basabilirsiniz.";
        },
        hint: "Kayıt anında açık arıza panosuna düşecek ve bakım ekibine iletilecektir."
    }
};

window.updateAssistantStep = function(stepNum) {
    const dialogue = window.assistantDialogues[stepNum] || window.assistantDialogues[1];
    const bubbleText = document.getElementById('assistantBubbleText');
    const stepTag = document.getElementById('asstStepTag');
    const hintText = document.getElementById('assistantHintText');
    const hintContainer = document.getElementById('assistantHint');
    const bubble = document.getElementById('assistantBubble');
    const mascot = document.getElementById('mascotRobot');

    if (stepTag) stepTag.innerText = dialogue.tag;
    if (hintContainer) {
        hintContainer.style.display = 'none';
    }

    if (bubbleText) {
        bubbleText.style.opacity = '0';
        setTimeout(() => {
            bubbleText.innerHTML = typeof dialogue.text === 'function' ? dialogue.text() : dialogue.text;
            bubbleText.style.opacity = '1';
        }, 120);
    }

    if (bubble) {
        bubble.style.borderColor = '#d93838';
        setTimeout(() => {
            bubble.style.borderColor = '#e2e8f0';
        }, 400);
    }

    if (mascot) {
        mascot.classList.add('mascot-nod');
        setTimeout(() => mascot.classList.remove('mascot-nod'), 600);
    }

    if (stepNum === 4) {
        window.applyAutoDetectedShift();
    }
};

window.animateAssistantReaction = function(notice) {
    const bubbleText = document.getElementById('assistantBubbleText');
    const mascot = document.getElementById('mascotRobot');
    if (bubbleText && notice) {
        bubbleText.style.opacity = '0';
        setTimeout(() => {
            bubbleText.innerHTML = notice;
            bubbleText.style.opacity = '1';
        }, 100);
    }
    if (mascot) {
        mascot.classList.add('mascot-nod');
        setTimeout(() => mascot.classList.remove('mascot-nod'), 600);
    }
};

// --- Çok Adımlı Form (Stepper) Mantığı ---

window.goToStep = (step) => {
    const currentActiveCard = document.querySelector('.card-step.active');
    const currentActiveNav = document.querySelector('.step-item.active');
    
    // Ãœst menÃ¼yÃ¼ gizle/gÃ¶ster ve adÄ±mlarÄ± yukarÄ± kaydÄ±r
    const topMenu = document.querySelector('.glass-top-menu');
    const stepperWrapper = document.querySelector('.stepper-wrapper');
    if (topMenu) {
        if (step > 1) {
            topMenu.classList.add('hidden-up');
            if (stepperWrapper) stepperWrapper.classList.add('stepper-up');
        } else {
            topMenu.classList.remove('hidden-up');
            if (stepperWrapper) stepperWrapper.classList.remove('stepper-up');
        }
    }
    
    if (currentActiveCard) {
        const currentStepNum = parseInt(currentActiveCard.id.replace('step', ''));
        if (currentStepNum === step) return;
        
        // Sadece ileri gidiyorsa doÄŸrula
        if (step > currentStepNum) {
            if (!validateStep(currentStepNum)) return;
            // Aradaki adÄ±mlarÄ± da doÄŸrula (atlama durumunda)
            for(let i = currentStepNum + 1; i < step; i++){
                if (!validateStep(i)) return; // Ã–nceki adÄ±m hatalÄ±ysa ileri atlayamaz
            }
        }
        
        currentActiveCard.classList.remove('active');
        if(currentActiveNav) currentActiveNav.classList.remove('active');
    }
    
    const targetCard = document.getElementById(`step${step}`);
    const targetNav = document.getElementById('nav-step' + step);
    
    if(targetCard && targetNav) {
        targetCard.classList.add('active');
        targetNav.classList.add('active');
        
        targetNav.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
        if (window.updateAssistantStep) window.updateAssistantStep(step);
        

        
        const firstInput = targetCard.querySelector('input, select, textarea');
        if(firstInput && !firstInput.dataset.customized) setTimeout(() => firstInput.focus(), 300);
    }
};

// --- Hızlı Bildirim & Toast Sistemi (Android & iOS Uyumlu) ---
window.showToast = function(msg, type = 'warning') {
    let container = document.getElementById('appToastNotice');
    if (!container) {
        container = document.createElement('div');
        container.id = 'appToastNotice';
        container.className = 'app-toast-notice';
        document.body.appendChild(container);
    }
    const icon = type === 'warning' ? '⚠️' : type === 'success' ? '✅' : 'ℹ️';
    container.innerHTML = `<span>${icon} ${escapeHtml(msg)}</span>`;
    container.classList.add('show');
    
    if (window._toastTimer) clearTimeout(window._toastTimer);
    window._toastTimer = setTimeout(() => {
        container.classList.remove('show');
    }, 2800);
};

window.nextStep = (currentStepNum) => {
    if (window.triggerFeedback) window.triggerFeedback();
    
    // Klavyeyi kapatıp Android reflow kaynaklı kayıpları engelle
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
    }
    
    if (validateStep(currentStepNum)) {
        if (currentStepNum === 6) {
            window.showSummaryOverlay();
        } else {
            window.goToStep(currentStepNum + 1);
        }
    }
};
function nextStep(currentStepNum) {
    window.nextStep(currentStepNum);
}

window.prevStep = (currentStepNum) => {
    if (window.triggerFeedback) window.triggerFeedback();

    if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
    }

    const prevNum = Math.max(1, currentStepNum - 1);
    window.goToStep(prevNum);
};
function prevStep(currentStepNum) {
    window.prevStep(currentStepNum);
}

// Android'de dokunmatik olayların güvenli yakalanması için global bağlayıcı
function bindIleriButtons() {
    document.querySelectorAll('.btn-ileri').forEach(btn => {
        if (btn.dataset.touchBound) return;
        btn.dataset.touchBound = "true";
        
        let lastAction = 0;
        const handleAdvancement = (e) => {
            const now = Date.now();
            if (now - lastAction < 350) {
                if (e && e.preventDefault) e.preventDefault();
                return;
            }
            lastAction = now;
            
            if (document.activeElement && typeof document.activeElement.blur === 'function') {
                document.activeElement.blur();
            }
            
            const card = btn.closest('.card-step');
            if (card && card.id) {
                const stepNum = parseInt(card.id.replace('step', ''), 10);
                if (!isNaN(stepNum)) {
                    if (e && e.preventDefault) e.preventDefault();
                    window.nextStep(stepNum);
                }
            }
        };

        btn.addEventListener('touchend', handleAdvancement, { passive: false });
        btn.addEventListener('click', handleAdvancement);
    });

    document.querySelectorAll('.btn-geri').forEach(btn => {
        if (btn.dataset.touchBound) return;
        btn.dataset.touchBound = "true";

        let lastAction = 0;
        const handleBack = (e) => {
            const now = Date.now();
            if (now - lastAction < 350) {
                if (e && e.preventDefault) e.preventDefault();
                return;
            }
            lastAction = now;

            if (document.activeElement && typeof document.activeElement.blur === 'function') {
                document.activeElement.blur();
            }

            const card = btn.closest('.card-step');
            if (card && card.id) {
                const stepNum = parseInt(card.id.replace('step', ''), 10);
                if (!isNaN(stepNum)) {
                    if (e && e.preventDefault) e.preventDefault();
                    window.prevStep(stepNum);
                }
            }
        };

        btn.addEventListener('touchend', handleBack, { passive: false });
        btn.addEventListener('click', handleBack);
    });
}
window.bindIleriButtons = bindIleriButtons;

window.showSummaryOverlay = () => {
    const userNameVal = (document.getElementById('userName').value || '').trim();
    document.getElementById('sum-name').innerText = userNameVal || '-';
    const cc = document.getElementById('costCenter');
    let ccText = (cc && cc.selectedIndex >= 0) ? cc.options[cc.selectedIndex].text : '-';
    // Remove prefix for summary display
    ccText = ccText.replace(/^[0-9]+-[0-9]+-/, '');
    document.getElementById('sum-dept').innerText = ccText;
    const mach = document.getElementById('machine');
    document.getElementById('sum-mach').innerText = (mach && mach.selectedIndex >= 0) ? mach.options[mach.selectedIndex].text : '-';
    const sh = document.getElementById('shift');
    document.getElementById('sum-shift').innerText = (sh && sh.selectedIndex >= 0) ? sh.options[sh.selectedIndex].text : '-';
    const jt = document.getElementById('jobType');
    const overlay = document.getElementById('summaryOverlay');

    const themeClasses = [
        'summary-theme-mekanik',
        'summary-theme-elektrik',
        'summary-theme-planli',
        'summary-theme-isg',
        'summary-theme-tekrar',
        'summary-theme-periyodik',
        'summary-theme-iyilestirme'
    ];
    overlay.classList.remove(...themeClasses);

    // Eski inline stilleri temizle ki CSS iş türü temaları net uygulansın
    overlay.querySelectorAll('.timeline-item').forEach(item => {
        item.style.backgroundColor = '';
        item.style.color = '';
        item.style.padding = '';
        item.style.marginBottom = '';
        const svg = item.querySelector('svg');
        if (svg) svg.style.color = '';
        const tTitle = item.querySelector('.t-title');
        if (tTitle) tTitle.style.color = '';
        const tVal = item.querySelector('.t-val');
        if (tVal) {
            tVal.style.backgroundColor = '';
            tVal.style.color = '';
            tVal.style.borderRadius = '';
            tVal.style.padding = '';
            tVal.style.display = '';
            tVal.style.fontWeight = '';
            tVal.style.boxShadow = '';
        }
    });

    if (jt && jt.selectedIndex >= 0 && jt.value) {
        const jobText = jt.options[jt.selectedIndex].text;
        document.getElementById('sum-job').innerText = jobText;

        const upperTr = jobText.toLocaleUpperCase('tr-TR');
        const upperEn = jobText.toUpperCase();
        const combined = upperTr + ' ' + upperEn;

        if (combined.includes('İSG') || combined.includes('ISG') || combined.includes('GÜVENLİĞİ') || combined.includes('GUVEN')) {
            overlay.classList.add('is-isg', 'summary-theme-isg');
            overlay.classList.remove('is-normal');
        } else {
            overlay.classList.remove('is-isg');
            overlay.classList.add('is-normal');

            if (combined.includes('MEKANİK') || combined.includes('MEKANIK')) {
                overlay.classList.add('summary-theme-mekanik');
            } else if (combined.includes('ELEKTRİK') || combined.includes('ELEKTRIK')) {
                overlay.classList.add('summary-theme-elektrik');
            } else if (combined.includes('PLANLI')) {
                overlay.classList.add('summary-theme-planli');
            } else if (combined.includes('TEKRAR')) {
                overlay.classList.add('summary-theme-tekrar');
            } else if (combined.includes('PERİYODİK') || combined.includes('PERIYODIK')) {
                overlay.classList.add('summary-theme-periyodik');
            } else if (combined.includes('İYİLEŞTİRME') || combined.includes('IYILESTIRME')) {
                overlay.classList.add('summary-theme-iyilestirme');
            }
        }
    } else {
        document.getElementById('sum-job').innerText = '-';
        overlay.classList.remove('is-isg');
        overlay.classList.add('is-normal');
    }

    document.getElementById('sum-desc').innerText = document.getElementById('description').value || '-';
    overlay.classList.remove('hidden');
};

window.closeSummaryOverlay = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    window.triggerFeedback();
    const overlay = document.getElementById('summaryOverlay');
    if (overlay) overlay.classList.add('hidden');
    if (window.updateAssistantStep) window.updateAssistantStep(6);
};

document.addEventListener('DOMContentLoaded', () => {
    const btn = document.getElementById('submitBtnOverlay');
    if(btn) {
        btn.addEventListener('click', (e) => {
            if (e && e.preventDefault) e.preventDefault();
            window.submitFaultForm(e);
        });
    }

    // Auto-detect shift and initialize assistant on load
    setTimeout(() => {
        if (window.applyAutoDetectedShift) window.applyAutoDetectedShift();
        if (window.updateAssistantStep) window.updateAssistantStep(1);
    }, 200);

    const mascot = document.getElementById('mascotRobot');
    if (mascot) {
        mascot.addEventListener('click', () => {
            if (window.animateAssistantReaction) {
                window.animateAssistantReaction("Size yardımcı olmaktan mutluluk duyuyorum! 🤖🔧");
            }
        });
    }

    const userNameEl = document.getElementById('userName');
    if (userNameEl) {
        userNameEl.addEventListener('input', () => {
            const currentActiveCard = document.querySelector('.card-step.active');
            if (currentActiveCard && currentActiveCard.id === 'step1') {
                const name = userNameEl.value.trim();
                const bubble = document.getElementById('assistantBubbleText');
                if (bubble && name.length >= 2) {
                    bubble.innerHTML = `Harika, <span class="asst-dynamic-val">${escapeHtml(name)}</span>! 'İleri' butonuna basarak devam edebilirsiniz.`;
                }
            }
        });
        const handleEnterKey = (e) => {
            if (e.key === 'Enter' || e.keyCode === 13 || e.which === 13) {
                e.preventDefault();
                userNameEl.blur();
                window.nextStep(1);
            }
        };
        userNameEl.addEventListener('keydown', handleEnterKey);
        userNameEl.addEventListener('keyup', (e) => {
            if (e.key === 'Enter' || e.keyCode === 13) {
                e.preventDefault();
                userNameEl.blur();
                window.nextStep(1);
            }
        });
    }

    // Dokunmatik butonları Android için hemen bağla
    if (window.bindIleriButtons) window.bindIleriButtons();

    // Adım 2: Bölüm Seçimi Dinamik Vurgu
    const costCenterEl = document.getElementById('costCenter');
    if (costCenterEl) {
        costCenterEl.addEventListener('change', () => {
            const currentActiveCard = document.querySelector('.card-step.active');
            if (currentActiveCard && currentActiveCard.id === 'step2') {
                const name = document.getElementById('userName')?.value.trim();
                let ccText = (costCenterEl.selectedIndex >= 0 && costCenterEl.value) 
                    ? costCenterEl.options[costCenterEl.selectedIndex].text.replace(/^[0-9]+-[0-9]+-/, '') 
                    : '';
                const bubble = document.getElementById('assistantBubbleText');
                if (bubble && ccText) {
                    bubble.innerHTML = `Teşekkürler <span class="asst-dynamic-val">${escapeHtml(name || 'Değerli Personel')}</span>! <span class="asst-dynamic-val">${escapeHtml(ccText)}</span> bölümü seçildi. 'İleri' butonuna basabilirsiniz.`;
                }
            }
        });
    }

    // Adım 3: Makine Seçimi Dinamik Vurgu
    const machineEl = document.getElementById('machine');
    if (machineEl) {
        machineEl.addEventListener('change', () => {
            const currentActiveCard = document.querySelector('.card-step.active');
            if (currentActiveCard && currentActiveCard.id === 'step3') {
                const name = document.getElementById('userName')?.value.trim();
                let machText = (machineEl.selectedIndex >= 0 && machineEl.value) 
                    ? machineEl.options[machineEl.selectedIndex].text 
                    : '';
                const bubble = document.getElementById('assistantBubbleText');
                if (bubble && machText) {
                    bubble.innerHTML = `Harika <span class="asst-dynamic-val">${escapeHtml(name || '')}</span>, <span class="asst-dynamic-val">${escapeHtml(machText)}</span> seçildi. 'İleri' butonuna basabilirsiniz.`;
                }
            }
        });
    }

    // Adım 4: Vardiya Değişimi Dinamik Vurgu
    const shiftEl = document.getElementById('shift');
    if (shiftEl) {
        shiftEl.addEventListener('change', () => {
            const currentActiveCard = document.querySelector('.card-step.active');
            if (currentActiveCard && currentActiveCard.id === 'step4') {
                let shText = (shiftEl.selectedIndex >= 0 && shiftEl.value) 
                    ? shiftEl.options[shiftEl.selectedIndex].text 
                    : '';
                const bubble = document.getElementById('assistantBubbleText');
                if (bubble && shText) {
                    bubble.innerHTML = `Vardiya <span class="asst-dynamic-val">${escapeHtml(shText)}</span> olarak belirlendi. 'İleri' butonuna basabilirsiniz.`;
                }
            }
        });
    }

    // Adım 5: İş Türü Değişimi Dinamik Vurgu
    const jobTypeEl = document.getElementById('jobType');
    if (jobTypeEl) {
        jobTypeEl.addEventListener('change', () => {
            const currentActiveCard = document.querySelector('.card-step.active');
            if (currentActiveCard && currentActiveCard.id === 'step5') {
                const name = document.getElementById('userName')?.value.trim();
                let jtText = (jobTypeEl.selectedIndex >= 0 && jobTypeEl.value) 
                    ? jobTypeEl.options[jobTypeEl.selectedIndex].text 
                    : '';
                const bubble = document.getElementById('assistantBubbleText');
                if (bubble && jtText) {
                    bubble.innerHTML = `İş türü olarak <span class="asst-dynamic-val">${escapeHtml(jtText)}</span> seçildi, <span class="asst-dynamic-val">${escapeHtml(name || '')}</span>. 'İleri' butonuna basabilirsiniz.`;
                }
            }
        });
    }

    // Adım 6: Açıklama Yazımı Dinamik Vurgu
    const descEl = document.getElementById('description');
    if (descEl) {
        descEl.addEventListener('input', () => {
            const currentActiveCard = document.querySelector('.card-step.active');
            if (currentActiveCard && currentActiveCard.id === 'step6') {
                const name = document.getElementById('userName')?.value.trim();
                const bubble = document.getElementById('assistantBubbleText');
                if (bubble && descEl.value.trim().length >= 5) {
                    bubble.innerHTML = `Açıklamanız kaydediliyor, <span class="asst-dynamic-val">${escapeHtml(name || 'Değerli Personel')}</span>! 'İleri' butonuna basarak özete geçebilirsiniz.`;
                }
            }
        });
    }
});

const validateStep = (step) => {
    const container = document.getElementById('step' + step);
    if (!container) return true;

    // Adım 1: Ad Soyad Kontrolü
    if (step === 1) {
        const userNameInput = document.getElementById('userName');
        const val = (userNameInput ? userNameInput.value : '').trim();
        if (!val || val.length < 2) {
            if (userNameInput) {
                userNameInput.style.borderColor = '#ef4444';
                userNameInput.classList.add('shake');
                setTimeout(() => userNameInput.classList.remove('shake'), 500);
                userNameInput.focus();
            }
            if (window.showToast) window.showToast('Lütfen adınızı ve soyadınızı yazınız.', 'warning');
            return false;
        } else {
            if (userNameInput) userNameInput.style.borderColor = '';
            return true;
        }
    }

    // Adım 2: Bölüm / Departman Kontrolü
    if (step === 2) {
        const ccSelect = document.getElementById('costCenter');
        const val = (ccSelect ? ccSelect.value : '').trim();
        if (!val) {
            const wrapper = ccSelect ? ccSelect.nextElementSibling : null;
            if (wrapper) {
                wrapper.classList.add('shake');
                setTimeout(() => wrapper.classList.remove('shake'), 500);
            }
            if (window.showToast) window.showToast('Lütfen işin yapılacağı bölümü seçiniz.', 'warning');
            return false;
        }
        return true;
    }

    // Adım 3: Makine / Ekipman Kontrolü
    if (step === 3) {
        const machSelect = document.getElementById('machine');
        const val = (machSelect ? machSelect.value : '').trim();
        if (!val) {
            const wrapper = machSelect ? machSelect.nextElementSibling : null;
            if (wrapper) {
                wrapper.classList.add('shake');
                setTimeout(() => wrapper.classList.remove('shake'), 500);
            }
            if (window.showToast) window.showToast('Lütfen arızalı makineyi seçiniz.', 'warning');
            return false;
        }
        return true;
    }

    // Adım 4: Vardiya Kontrolü
    if (step === 4) {
        const shiftSelect = document.getElementById('shift');
        let val = (shiftSelect ? shiftSelect.value : '').trim();
        if (!val) {
            if (window.applyAutoDetectedShift) window.applyAutoDetectedShift();
            val = (shiftSelect ? shiftSelect.value : '').trim();
        }
        if (!val) {
            if (window.showToast) window.showToast('Lütfen bir vardiya seçiniz.', 'warning');
            return false;
        }
        return true;
    }

    // Adım 5: İş Türü Kontrolü
    if (step === 5) {
        const jtSelect = document.getElementById('jobType');
        const val = (jtSelect ? jtSelect.value : '').trim();
        if (!val) {
            const grid = document.getElementById('jobTypeQuickGrid');
            if (grid) {
                grid.classList.add('shake');
                setTimeout(() => grid.classList.remove('shake'), 500);
            }
            if (window.showToast) window.showToast('Lütfen arıza / iş türünü seçiniz.', 'warning');
            return false;
        }
        return true;
    }

    // Adım 6: Detaylı Açıklama Kontrolü
    if (step === 6) {
        const descInput = document.getElementById('description');
        const val = (descInput ? descInput.value : '').trim();
        if (!val || val.length < 3) {
            if (descInput) {
                descInput.style.borderColor = '#ef4444';
                descInput.classList.add('shake');
                setTimeout(() => descInput.classList.remove('shake'), 500);
                descInput.focus();
            }
            if (window.showToast) window.showToast('Lütfen arıza veya talep hakkında kısa bir açıklama yazınız.', 'warning');
            return false;
        } else {
            if (descInput) descInput.style.borderColor = '';
            return true;
        }
    }

    return true;
};
window.validateStep = validateStep;

// Form submit baÅŸarÄ±lÄ± olduÄŸunda veya gÃ¼Ã§ butonuna basÄ±ldÄ±ÄŸÄ±nda ilk adÄ±ma dÃ¶ndÃ¼r
window.resetStepper = () => {
    const overlay = document.getElementById('summaryOverlay');
    if(overlay) overlay.classList.add('hidden');
    document.querySelectorAll('.card-step').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.step-item').forEach(el => el.classList.remove('active'));
    
    // Üst menüyü ve adımları geri getir
    const topMenu = document.querySelector('.glass-top-menu');
    const stepperWrapper = document.querySelector('.stepper-wrapper');
    if (topMenu) topMenu.classList.remove('hidden-up');
    if (stepperWrapper) stepperWrapper.classList.remove('stepper-up');
    
    const step1 = document.getElementById('step1');
    const navStep1 = document.getElementById('nav-step1');
    if (step1) step1.classList.add('active');
    if (navStep1) {
        navStep1.classList.add('active');
        navStep1.scrollIntoView({ behavior: 'smooth', inline: 'center' });
    }
    
    // Fotoğraf Butonunu ve Seçimlerini Sıfırla
    const openPhotoModalBtn = document.getElementById('openPhotoModalBtn');
    if (openPhotoModalBtn) {
        const photoCompactText = document.getElementById('photoCompactText');
        if (photoCompactText) photoCompactText.innerText = "Fotoğraf";
        openPhotoModalBtn.style.color = "";
        openPhotoModalBtn.style.background = "";
        openPhotoModalBtn.style.borderColor = "";
        
        const cameraInput = document.getElementById('cameraInput');
        const fileInput = document.getElementById('fileInput');
        if(cameraInput) cameraInput.value = "";
        if(fileInput) fileInput.value = "";
    }
    
    // Formu ve görsel seçimleri temizle
    const faultFormEl = document.getElementById('faultForm');
    if (faultFormEl) faultFormEl.reset();
    document.querySelectorAll('.custom-select-item.selected, .job-quick-card.selected, .shift-quick-btn.selected').forEach(el => {
        el.classList.remove('selected');
    });
    document.querySelectorAll('.input-filled').forEach(el => el.classList.remove('input-filled'));
    if (typeof populateMachinesForDepartment === 'function') {
        populateMachinesForDepartment('');
    }
    if (costCenterSelect) {
        costCenterSelect.dispatchEvent(new Event('optionsUpdated'));
    }
    if (window.updateAssistantStep) {
        window.updateAssistantStep(1);
    }
};

window.adminLogin = async () => {
    const modal = document.getElementById('adminLoginModal');
    if (modal) {
        modal.classList.remove('hidden');
        document.getElementById('adminPasswordInput').value = '';
        setTimeout(() => document.getElementById('adminPasswordInput').focus(), 100);
    }
};

window.closeAdminLogin = () => {
    const modal = document.getElementById('adminLoginModal');
    if (modal) modal.classList.add('hidden');
};

window.submitAdminModalLogin = () => {
    const passInput = document.getElementById('adminPasswordInput');
    if (passInput.value === "12345") { 
        sessionStorage.setItem("isAdmin", "true");
        
        // Admin GiriÅŸ YaptÄ±ÄŸÄ±nda Mail GÃ¶nderimi (Bekletmeden arka planda)
        db.collection('ayarlar').doc('adminEmail').get().then(mailDoc => {
            if (mailDoc.exists && mailDoc.data().key && mailDoc.data().loginMailEnabled !== false) {
                const accessKey = mailDoc.data().key;
                const targetEmail = mailDoc.data().targetEmail || "";
                
                if(accessKey.startsWith("http")) {
                    fetch(accessKey, {
                        method: 'POST',
                        mode: 'no-cors',
                        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                        body: JSON.stringify({
                            type: 'login',
                            targetEmail: targetEmail,
                            subject: "âš ï¸ Admin GiriÅŸi",
                            description: `Sisteminize an itibariyle ÅŸifre ile baÅŸarÄ±lÄ± bir Admin giriÅŸi yapÄ±lmÄ±ÅŸtÄ±r.\nTarih: ${new Date().toLocaleString('tr-TR')}`
                        })
                    }).catch(e=>console.log(e));
                } else {
                    fetch('https://api.web3forms.com/submit', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                        body: JSON.stringify({
                            access_key: accessKey,
                            subject: "âš ï¸ SÄ°STEM GÃœVENLÄ°ÄÄ°: Ana Sayfadan Admin Paneline GiriÅŸ YapÄ±ldÄ±",
                            from_name: "BakÄ±m Sistemi",
                            email: "sistem@bildirim.com",
                            message: `Sisteminize (Ana Sayfa Ã¼zerinden) ÅŸifre ile baÅŸarÄ±lÄ± bir Admin giriÅŸi yapÄ±lmÄ±ÅŸtÄ±r.\nTarih: ${new Date().toLocaleString('tr-TR')}`
                        })
                    }).catch(e=>console.log(e));
                }
            }
        }).catch(e => console.log("Mail gÃ¶nderilemedi."));

        window.location.href = "admin.html";
    } else {
        alert("HatalÄ± ÅŸifre!");
        passInput.value = "";
        passInput.focus();
    }
};

// GÃ¶nder Butonu GÃ¶rÃ¼nÃ¼rlÃ¼k ve Neon KontrolÃ¼
const descriptionInput = document.getElementById('description');
const submitNeonBtn = document.getElementById('submitBtn');
const navCenterWrap = document.querySelector('.nav-center-wrap');

if (descriptionInput) {
    descriptionInput.addEventListener('input', function() {
        if (this.value.trim().length > 3) {
            if(submitNeonBtn) submitNeonBtn.classList.add('ready-to-submit');
            if(navCenterWrap) navCenterWrap.classList.add('show-btn');
        } else {
            if(submitNeonBtn) submitNeonBtn.classList.remove('ready-to-submit');
            if(navCenterWrap) navCenterWrap.classList.remove('show-btn');
        }
    });
}

// --- OTOMATİK GOOGLE SHEETS CANLI SENKRONİZASYONU ---
// Sayfa açıldığında güncel makine ve bölüm tablosunu önbelleksiz okur,
// hem ekrana anında yansıtır hem değişiklik varsa Firestore'u günceller.
async function autoSyncGoogleSheet(force = false) {
    if (isSheetSyncing) return;
    if (!force && lastSheetSyncTime && (Date.now() - lastSheetSyncTime < 45000)) return;
    isSheetSyncing = true;
    try {
        const fetchGVizJSONP = (url, timeoutMs = 12000) => new Promise((resolve, reject) => {
            const cb = 'gviz_' + Date.now() + '_' + Math.round(Math.random() * 1000000);
            const script = document.createElement('script');
            let settled = false;

            const cleanup = () => {
                try { delete window[cb]; } catch (_) { window[cb] = undefined; }
                if (script.parentNode) script.parentNode.removeChild(script);
            };

            const timer = setTimeout(() => {
                if (!settled) {
                    settled = true;
                    cleanup();
                    reject(new Error('JSONP zaman aşımı'));
                }
            }, timeoutMs);

            window[cb] = (data) => {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                cleanup();
                resolve(data);
            };

            script.onerror = () => {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                cleanup();
                reject(new Error('JSONP başarısız'));
            };

            script.src = url.replace('tqx=out:json', 'tqx=out:json;responseHandler:' + cb) + '&_t=' + Date.now();
            document.body.appendChild(script);
        });

        const sheetUrl = "https://docs.google.com/spreadsheets/d/1n4FONdt1lCVZ9MwNzkw3O3ljs97nWVshz6Ke6Sn7_zY/gviz/tq?tqx=out:json&gid=1434126787";
        const data = await fetchGVizJSONP(sheetUrl);

        const sheetUrl2 = "https://docs.google.com/spreadsheets/d/17SimRKvaSCkCSTQcW8rQzn-xgJX9lpYE0t6FME_qANA/gviz/tq?tqx=out:json&gid=149476655";
        let data2 = null;
        try {
            data2 = await fetchGVizJSONP(sheetUrl2);
        } catch (err) {
            console.warn("2. tablo alınamadı:", err);
        }

        if (!data || !data.table || !data.table.rows) throw new Error("Tablo verisi alınamadı.");

        const departments = new Set();
        const machines = new Set();
        const machineMap = {};
        const jobTypes = new Set();
        const shifts = new Set();

        for (const r of data.table.rows) {
            if (!r || !r.c) continue;
            const cols = r.c;
            if (cols.length < 3) continue;

            const rawDept = cols[1] && cols[1].v !== null && cols[1].v !== undefined
                ? String(cols[1].v).trim().replace(/\s+/g, ' ')
                : '';
            const rawMach = cols[2] && cols[2].v !== null && cols[2].v !== undefined
                ? String(cols[2].v).trim().replace(/\s+/g, ' ')
                : '';

            const deptTrUp = rawDept.toLocaleUpperCase('tr-TR');
            const machTrUp = rawMach.toLocaleUpperCase('tr-TR');

            // Başlık veya yalnızca sayıdan oluşan alt bilgi satırlarını atla
            if (
                !rawDept ||
                /^\d+$/.test(rawDept) ||
                deptTrUp.includes('MALİYET MERKEZİ') ||
                deptTrUp.includes('MALIYET MERKEZI')
            ) {
                continue;
            }

            const dept = rawDept.toUpperCase();
            departments.add(dept);

            if (
                rawMach &&
                machTrUp !== 'MAKİNE ADI' &&
                machTrUp !== 'MAKINE ADI' &&
                machTrUp !== 'HAZIRLAYAN' &&
                machTrUp !== 'FUAT ÇETİN'
            ) {
                const mach = rawMach.toUpperCase();
                machines.add(mach);
                if (!machineMap[dept]) machineMap[dept] = new Set();
                machineMap[dept].add(mach);
            }
        }

        const deptArray = Array.from(departments).sort((a, b) => a.localeCompare(b, 'tr'));
        const machArray = Array.from(machines).sort((a, b) => a.localeCompare(b, 'tr'));
        const finalMap = {};
        Object.keys(machineMap).forEach(k => {
            finalMap[k] = Array.from(machineMap[k]).sort((a, b) => a.localeCompare(b, 'tr'));
        });

        if (data2 && data2.table && data2.table.rows) {
            for (const r of data2.table.rows) {
                if (!r || !r.c) continue;
                const jt = r.c[6] && r.c[6].v ? String(r.c[6].v).trim().replace(/\s+/g, ' ') : '';
                const jtUp = jt.toLocaleUpperCase('tr-TR');
                if (jt && jtUp !== 'İŞ İSTEK TÜRÜ' && jtUp !== 'IS ISTEK TURU') {
                    jobTypes.add(jt.toUpperCase());
                }

                const sh = r.c[7] && r.c[7].v ? String(r.c[7].v).trim().replace(/\s+/g, ' ') : '';
                const shUp = sh.toLocaleUpperCase('tr-TR');
                if (sh && shUp !== 'VARDİYA' && shUp !== 'VARDIYA') {
                    shifts.add(sh.toUpperCase());
                }
            }
        }

        const jobTypeArray = Array.from(jobTypes);
        const shiftArray = Array.from(shifts);

        // 1. Önce bu cihazdaki ekrana ANINDA uygula (Firestore gecikse veya önbellek eski olsa bile yeni makineler hemen görünsün)
        hasLiveSheetData = true;
        lastSheetSyncTime = Date.now();
        if (deptArray.length > 0) applyDepartmentsList(deptArray);
        if (Object.keys(finalMap).length > 0) applyMachineMap(finalMap);
        if (jobTypeArray.length > 0) applySimpleDropdownList('jobType', jobTypeArray);
        if (shiftArray.length > 0) applySimpleDropdownList('shift', shiftArray);

        // 2. Değişiklik varsa Firestore'u güncelle
        const normalizeMapForCompare = (m) => {
            const out = {};
            Object.keys(m || {}).sort().forEach(k => {
                out[k] = Array.isArray(m[k]) ? [...m[k]].sort() : [];
            });
            return JSON.stringify(out);
        };

        let shouldWriteToFirestore = true;
        try {
            const existingMapDoc = await db.collection('ayarlar').doc('machineMap').get({ source: 'server' });
            const existingDeptDoc = await db.collection('ayarlar').doc('departments').get({ source: 'server' });
            if (existingMapDoc.exists && existingDeptDoc.exists) {
                const sameMap = normalizeMapForCompare(existingMapDoc.data()) === normalizeMapForCompare(finalMap);
                const prevDepts = Array.isArray(existingDeptDoc.data().list) ? [...existingDeptDoc.data().list].sort() : [];
                const sameDepts = JSON.stringify(prevDepts) === JSON.stringify([...deptArray].sort());
                if (sameMap && sameDepts) {
                    shouldWriteToFirestore = false;
                }
            }
        } catch (_) {
            // Sunucu karşılaştırması başarısızsa senkronize etmeyi dene
        }

        if (shouldWriteToFirestore) {
            const writes = [];
            if (deptArray.length > 0) writes.push(db.collection('ayarlar').doc('departments').set({ list: deptArray }));
            if (machArray.length > 0) writes.push(db.collection('ayarlar').doc('machines').set({ list: machArray }));
            if (Object.keys(finalMap).length > 0) writes.push(db.collection('ayarlar').doc('machineMap').set(finalMap));
            if (jobTypeArray.length > 0) writes.push(db.collection('ayarlar').doc('jobTypes').set({ list: jobTypeArray }));
            if (shiftArray.length > 0) writes.push(db.collection('ayarlar').doc('shifts').set({ list: shiftArray }));
            writes.push(db.collection('ayarlar').doc('lastSync').set({
                date: new Date().toLocaleDateString('tr-TR'),
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            }));
            await Promise.all(writes);
            console.log("Google Sheets canlı senkronizasyon tamamlandı: " + deptArray.length + " bölüm, " + machArray.length + " makine.");
        }
    } catch (err) {
        console.warn("Otomatik Google Sheets senkronizasyonu atlandı:", err);
    } finally {
        isSheetSyncing = false;
    }
}

// İlk açılışta hiç beklemeden güncel makineleri Google E-Tablo'dan çek
autoSyncGoogleSheet(true);

// Uygulama arka plandan öne geldiğinde veya internet geri geldiğinde otomatik tazele
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
        autoSyncGoogleSheet(false);
    }
});
window.addEventListener('online', () => {
    autoSyncGoogleSheet(true);
});






window.getJobTypeHTML = (jobType) => {
    if (!jobType || jobType === '-') return '-';
    let bg = '#e2e8f0';
    let color = '#4a5568';
    const text = jobType.toUpperCase();
    
    if (text.includes('MEKANİK') || text.includes('MEKANİK')) { bg = '#00FFFF'; color = '#000000'; }
    else if (text.includes('ELEKTRİK') || text.includes('ELEKTRİK')) { bg = '#FFFF00'; color = '#000000'; }
    else if (text.includes('PLANLI')) { bg = '#FFA500'; color = '#000000'; }
    else if (text.includes('TEKRAR')) { bg = '#FF00FF'; color = '#FFFFFF'; }
    else if (text.includes('isg') || text.includes('İSG') || text.includes('GÜVENLİĞİ')) { bg = '#FF0000'; color = '#FFFFFF'; }
    else if (text.includes('ARIZA')) { bg = '#fee2e2'; color = '#991b1b'; } // Varsayılan arıza
    else if (text.includes('PERİYODİK') || text.includes('PERIYODIK')) { bg = '#dbeafe'; color = '#1e40af'; }
    else if (text.includes('KESTİRİMCİ') || text.includes('KESTIRIMCI')) { bg = '#f3e8ff'; color = '#6b21a8'; }
    else if (text.includes('İYİLEŞTİRME') || text.includes('IYILESTIRME')) { bg = '#dcfce7'; color = '#166534'; }

    return `<span style="background-color: ${bg}; color: ${color}; padding: 2px 6px; border-radius: 0px; font-size: 0.85em; font-weight: 600; display: inline-block; white-space: nowrap;">${jobType}</span>`;
};

window.getRowBgColor = (jobType) => {
    if (!jobType) return 'transparent';
    const text = jobType.toUpperCase();
    if (text.includes('MEKANİK') || text.includes('MEKANİK')) return '#00FFFF';
    if (text.includes('ELEKTRİK') || text.includes('ELEKTRİK')) return '#FFFF00';
    if (text.includes('PLANLI')) return '#FFA500';
    if (text.includes('TEKRAR')) return '#FF00FF';
    if (text.includes('İSG') || text.includes('İSG') || text.includes('GÜVENLİĞİ')) return '#FF0000';
    return 'transparent';
};

// --- Custom Select Searchable List ---
function makeSelectSearchable(selectId) {
    const select = document.getElementById(selectId);
    if (!select || select.dataset.customized) return;
    select.dataset.customized = "true";
    
    const wrapper = document.createElement('div');
    wrapper.className = 'custom-select-wrapper';
    const list = document.createElement('div');
    list.className = 'custom-select-list';
    
    
    wrapper.appendChild(list);
    
    select.parentNode.insertBefore(wrapper, select.nextSibling);
    select.style.display = 'none';
    
    const render = (filter = '') => {
        list.innerHTML = '';
        const searchVal = filter.toLowerCase("tr-TR");
        Array.from(select.options).forEach(opt => {
            if (opt.value === '') return;
            if (opt.text.toLowerCase("tr-TR").includes(searchVal)) {
                const item = document.createElement('div');
                item.className = 'custom-select-item';
                if(select.value === opt.value) item.classList.add('selected');
                
                let displayText = opt.text;
                if (selectId === 'costCenter') {
                    displayText = displayText.replace(/^[0-9]+-[0-9]+-/, '');
                }
                
                if (selectId === 'jobType') {
                    const rowBg = window.getRowBgColor(opt.text);
                    item.innerText = displayText;
                    if (rowBg !== 'transparent') {
                        item.style.backgroundColor = rowBg;
                        item.style.color = (rowBg === '#FF00FF' || rowBg === '#FF0000') ? '#FFFFFF' : '#000000';
                        item.style.fontWeight = 'bold';
                        item.style.borderBottom = '1px solid rgba(0,0,0,0.1)';
                        item.style.borderRadius = '0';
                    }
                } else {
                    item.innerText = displayText;
                }
                
                item.onclick = () => {
                    window.triggerFeedback();
                    select.value = opt.value;
                    select.dispatchEvent(new Event('change'));
                    list.querySelectorAll('.custom-select-item').forEach(el => el.classList.remove('selected'));
                    item.classList.add('selected');
                    
                    const stepEl = select.closest('.card-step');
                    if(stepEl) {
                        const currentStep = parseInt(stepEl.id.replace('step', ''));
                        setTimeout(() => window.nextStep(currentStep), 200);
                    }
                };
                list.appendChild(item);
            }
        });
    };
    
    
    
    const observer = new MutationObserver(() => render());
    observer.observe(select, { childList: true });
    select.addEventListener('optionsUpdated', () => {
        render();
        if (!select.value) {
            list.scrollTop = 0;
        }
    });
    
    render();
}

const initSearchableSelects = () => {
    ['costCenter', 'machine'].forEach(id => makeSelectSearchable(id));
};
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSearchableSelects);
} else {
    initSearchableSelects();
}

















// --- SIDE MENU LOGIC ---
window.toggleMenu = () => {
    const menu = document.getElementById('sideMenu');
    const overlay = document.getElementById('menuOverlay');
    if (!menu || !overlay) return;
    
    menu.classList.toggle('open');
    if (menu.classList.contains('open')) {
        overlay.classList.remove('hidden');
    } else {
        overlay.classList.add('hidden');
    }
};

window.menuAction = (action) => {
    if (action === 'home') {
        window.resetStepper();
    } else if (action === 'admin') {
        // adminModal is actually adminLoginModal in index.html
        const adminModal = document.getElementById('adminLoginModal');
        if (adminModal) {
            adminModal.classList.remove('hidden');
            setTimeout(() => document.getElementById('adminPasswordInput').focus(), 100);
        }
    } else if (action === 'board') {
        const boardModal = document.getElementById('faultBoardModal');
        if (boardModal) {
            boardModal.classList.remove('hidden');
            loadFaultBoard();
        }
    } else if (action === 'sendMessage' || action === 'whatsappMessage') {
        const waModal = document.getElementById('whatsappMessageModal');
        const msgInput = document.getElementById('msgContent');
        const sendBtn = document.getElementById('waSendBtn') || document.querySelector('#whatsappMessageModal .wa-send-btn');
        const chatBody = document.getElementById('waChatBody');

        if (window.clearWaTimers) window.clearWaTimers();
        if (window.hideWaInlineNotice) window.hideWaInlineNotice();

        if (waModal) waModal.classList.remove('hidden');
        if (window.innerWidth <= 768) {
            document.body.style.overflow = 'hidden';
        }

        // Android ve iOS'ta mesaj alanı ve gönder butonu anında aktif olsun (bekletme kilidi yok)
        if (msgInput) {
            msgInput.disabled = false;
            msgInput.placeholder = "Mesajınızı yazın...";
        }
        if (sendBtn) {
            sendBtn.disabled = false;
            sendBtn.style.opacity = '1';
        }

        if (chatBody) {
            const nowStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
            chatBody.innerHTML = `
                <div class="wa-date-chip">Bugün</div>
                <div class="wa-message wa-received">
                    <div class="wa-message-text">Merhaba, AKG Bakım Ekibi'ne hoş geldiniz. Açık iş isteğiniz, arızanız, öneri veya talebiniz hakkında mesajınızı aşağıya yazıp hemen gönderebilirsiniz.</div>
                    <div class="wa-message-time">${nowStr}</div>
                </div>
            `;
            chatBody.scrollTop = chatBody.scrollHeight;
        }

        if (window.syncWaModalViewport) {
            window.syncWaModalViewport();
        }
    }
};

window.loadFaultBoard = async () => {
    const tableHeader = document.getElementById('faultBoardTableHeader');
    const tableBody = document.getElementById('faultBoardTableBody');
    const loadingDiv = document.getElementById('faultBoardLoading');
    
    tableHeader.innerHTML = '';
    tableBody.innerHTML = '';
    loadingDiv.style.display = 'block';

    try {
        // 1. AyarlarÄ± al
        let settings = {
            colDate: true, colName: true, colDept: true, 
            colMachine: true, colShift: false, colJobType: false, colDesc: true
        };
        const settingsDoc = await db.collection('ayarlar').doc('boardSettings').get();
        if (settingsDoc.exists) {
            settings = { ...settings, ...settingsDoc.data() };
        }

        // 2. Tablo BaÅŸlÄ±klarÄ±nÄ± OluÅŸtur
        let headersHTML = '';
        if (settings.colDate) headersHTML += '<th style="padding: 2px 4px; border-bottom: 2px solid #ddd;">Tarih</th>';
        if (settings.colName) headersHTML += '<th style="padding: 2px 4px; border-bottom: 2px solid #ddd;">Kişi</th>';
        if (settings.colDept) headersHTML += '<th style="padding: 2px 4px; border-bottom: 2px solid #ddd;">Departman</th>';
        if (settings.colMachine) headersHTML += '<th style="padding: 2px 4px; border-bottom: 2px solid #ddd;">Makine</th>';
        if (settings.colShift) headersHTML += '<th style="padding: 2px 4px; border-bottom: 2px solid #ddd;">Vardiya</th>';
        if (settings.colJobType) headersHTML += '<th style="padding: 2px 4px; border-bottom: 2px solid #ddd;">İş Tipi</th>';
        if (settings.colDesc) headersHTML += '<th style="padding: 2px 4px; border-bottom: 2px solid #ddd;">Açıklama</th>';
        tableHeader.innerHTML = headersHTML;

        // 3. Sadece AÃ§Ä±k ArÄ±zalarÄ± Getir
        // Firebase index hatasÄ±nÄ± Ã¶nlemek iÃ§in orderBy'Ä± yerel olarak yapacaÄŸÄ±z
        const snapshot = await db.collection('arizalar').where('status', 'in', ['Açık', 'AÃ§Ä±k']).get();
        
        loadingDiv.style.display = 'none';

        if (snapshot.empty) {
            tableBody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:20px; color:#666;">Şu an açık arıza bulunmamaktadır. 😉</td></tr>`;
            return;
        }

        // Verileri al ve timestamp'e gÃ¶re azalan (yeniden eskiye) sÄ±rala
        const docs = [];
        snapshot.forEach(doc => docs.push(doc.data()));
        const getTime = (data) => {
            if (data.timestamp) {
                if (typeof data.timestamp.toMillis === 'function') return data.timestamp.toMillis();
                if (typeof data.timestamp === 'string') return new Date(data.timestamp).getTime();
            }
            if (data.createdAt) {
                if (typeof data.createdAt.toMillis === 'function') return data.createdAt.toMillis();
                if (typeof data.createdAt === 'string') return new Date(data.createdAt).getTime();
            }
            if (data.tarih_saat) {
                 try {
                     const parts = data.tarih_saat.split(' ');
                     const d = parts[0].split('.');
                     const t = parts[1] ? parts[1].split(':') : ['00','00','00'];
                     if (d.length === 3) return new Date(d[2], d[1]-1, d[0], t[0], t[1], t[2]||'00').getTime();
                 } catch(e) {}
            }
            return 0;
        };
        docs.sort((a, b) => getTime(b) - getTime(a));

        // 4. Verileri Tabloya Yaz
        let rowsHTML = '';
        let currentGroupDate = '';
        let colspanCount = 0;
        if(settings.colDate) colspanCount++;
        if(settings.colName) colspanCount++;
        if(settings.colDept) colspanCount++;
        if(settings.colMachine) colspanCount++;
        if(settings.colShift) colspanCount++;
        if(settings.colJobType) colspanCount++;
        if(settings.colDesc) colspanCount++;

        docs.forEach(data => {
            // Tarih verisini hem eski hem yeni formata gÃ¶re al
            let dateStr = '-';
            if (data.createdAt && typeof data.createdAt.toDate === 'function') {
                dateStr = data.createdAt.toDate().toLocaleString('tr-TR');
            } else if (data.timestamp) {
                if (typeof data.timestamp === 'string') {
                    dateStr = new Date(data.timestamp).toLocaleString('tr-TR');
                } else if (typeof data.timestamp.toDate === 'function') {
                    dateStr = data.timestamp.toDate().toLocaleString('tr-TR');
                }
            } else if (data.tarih_saat) {
                dateStr = data.tarih_saat;
            }

            let justDate = dateStr.split(' ')[0];
            if (justDate !== currentGroupDate && dateStr !== '-') {
                currentGroupDate = justDate;
                rowsHTML += `<tr><td colspan="${colspanCount}" style="background-color:#7FFFD4; color:#111827; font-weight:bold; padding:8px 10px; text-align:left; border-bottom:2px solid #D1D5DB; border-top:4px solid #D1D5DB;">📅 ${currentGroupDate} Tarihli Arızalar</td></tr>`;
            }

            const name = data.userName || data.bildiren || data.name || '-';
            const dept = data.costCenter || data.department || '-';
            const machine = data.machine || data.makine || '-';
            const shift = data.shift || data.vardiya || '-';
            const jobType = data.jobType || data.ariza_tipi || '-';
            const desc = data.description || data.aciklama || '-';
            
            const rowBg = window.getRowBgColor(jobType);
            const rowTextColor = (rowBg === '#FF00FF' || rowBg === '#FF0000') ? '#FFFFFF' : '#333333';
            
            rowsHTML += `<tr style="border-bottom: 1px solid #ccc; background-color: ${rowBg}; color: ${rowTextColor};">`;
            if (settings.colDate) rowsHTML += `<td style="padding: 2px 4px;">${dateStr.includes(' ') ? dateStr.split(' ')[1] : dateStr}</td>`; // Sadece saat gosterelim gruplama oldugu icin
            if (settings.colName) rowsHTML += `<td style="padding: 2px 4px;">${name}</td>`;
            if (settings.colDept) rowsHTML += `<td style="padding: 2px 4px;">${dept}</td>`;
            if (settings.colMachine) rowsHTML += `<td style="padding: 2px 4px;">${machine}</td>`;
            if (settings.colShift) rowsHTML += `<td style="padding: 2px 4px;">${shift}</td>`;
            if (settings.colJobType) rowsHTML += `<td style="padding: 2px 4px;">${window.getJobTypeHTML(jobType)}</td>`;
            if (settings.colDesc) rowsHTML += `<td style="padding: 2px 4px;">${desc}</td>`;
            rowsHTML += '</tr>';
        });

        tableBody.innerHTML = rowsHTML;

    } catch (err) {
        console.error("Pano yÃ¼klenirken hata:", err);
        loadingDiv.innerText = "Veriler yÃ¼klenirken bir hata oluÅŸtu!";
        // Hata durumunda index bazlÄ± orderBy hatasÄ± olabilir (Firebase index istiyor olabilir).
        // Index yoksa alert verip console.log'dan linki tÄ±klamalarÄ±nÄ± hatÄ±rlatmalÄ±yÄ±z, ancak 
        // orderBy olmadan basit getirip js'de sÄ±ralamak daha gÃ¼venli (aylÄ±k bakÄ±m olduÄŸu iÃ§in sayÄ± azdÄ±r).
    }
};



// --- // --- BAKIM EKİBİNE MESAJ GÖNDER (ANDROID & iOS OPTİMİZE) ---
let waActiveTimers = [];
let waNoticeTimer = null;
let isSendingWaMessage = false;

window.clearWaTimers = () => {
    waActiveTimers.forEach(id => clearTimeout(id));
    waActiveTimers = [];
};

window.showWaInlineNotice = (text, type = 'warn', durationMs = 3200) => {
    const noticeEl = document.getElementById('waInlineNotice');
    if (!noticeEl) return;
    clearTimeout(waNoticeTimer);
    noticeEl.textContent = text;
    noticeEl.classList.remove('hidden', 'is-error', 'is-success');
    if (type === 'error') noticeEl.classList.add('is-error');
    if (type === 'success') noticeEl.classList.add('is-success');
    if (durationMs > 0) {
        waNoticeTimer = setTimeout(() => {
            noticeEl.classList.add('hidden');
        }, durationMs);
    }
};

window.hideWaInlineNotice = () => {
    const noticeEl = document.getElementById('waInlineNotice');
    if (noticeEl) {
        clearTimeout(waNoticeTimer);
        noticeEl.classList.add('hidden');
    }
};

window.syncWaModalViewport = () => {
    const waModal = document.getElementById('whatsappMessageModal');
    if (!waModal || waModal.classList.contains('hidden')) return;
    if (window.innerWidth <= 768) {
        const vv = window.visualViewport;
        const visibleHeight = vv ? Math.round(vv.height) : window.innerHeight;
        const offsetTop = vv ? Math.max(0, Math.round(vv.offsetTop)) : 0;
        waModal.style.setProperty('height', visibleHeight + 'px', 'important');
        waModal.style.setProperty('top', offsetTop + 'px', 'important');
        waModal.style.setProperty('bottom', 'auto', 'important');
        const chatBody = document.getElementById('waChatBody');
        if (chatBody) {
            chatBody.scrollTop = chatBody.scrollHeight;
        }
    } else {
        waModal.style.removeProperty('height');
        waModal.style.removeProperty('top');
        waModal.style.removeProperty('bottom');
    }
};

window.closeWhatsappModal = () => {
    window.clearWaTimers();
    window.hideWaInlineNotice();
    const waModal = document.getElementById('whatsappMessageModal');
    const msgInput = document.getElementById('msgContent');
    if (msgInput) msgInput.blur();
    document.body.style.overflow = '';
    if (waModal) {
        waModal.classList.add('hidden');
        waModal.style.removeProperty('height');
        waModal.style.removeProperty('top');
        waModal.style.removeProperty('bottom');
    }
};

if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', window.syncWaModalViewport);
    window.visualViewport.addEventListener('scroll', window.syncWaModalViewport);
}
window.addEventListener('resize', window.syncWaModalViewport);

document.addEventListener('DOMContentLoaded', () => {
    // V3: Onbellekten gelebilecek eski menu dugmelerini temizle.
    document.querySelectorAll('.admin-login-corner, .bottom-power-wrapper, .btn-power').forEach(el => el.remove());
    const topMenu = document.querySelector('.glass-top-menu');
    if (topMenu) {
        topMenu.querySelectorAll('button[title="Yönetici Paneli"], button[title="Kapat"]').forEach(el => el.remove());
    }
    const faultBoardClose = document.querySelector('#faultBoardModal button');
    if (faultBoardClose) {
        faultBoardClose.style.color = '#e53e3e';
        faultBoardClose.style.fontWeight = 'bold';
    }

    // Android & Masaüstü mesaj kutusu olayları
    const msgInput = document.getElementById('msgContent');
    if (msgInput) {
        msgInput.addEventListener('focus', () => {
            [60, 220, 450].forEach(delay => {
                setTimeout(() => {
                    if (window.syncWaModalViewport) window.syncWaModalViewport();
                    try { msgInput.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {}
                }, delay);
            });
        });
        msgInput.addEventListener('blur', () => {
            setTimeout(() => {
                if (window.syncWaModalViewport) window.syncWaModalViewport();
            }, 120);
        });
        msgInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                window.sendWhatsappMessage();
            }
        });
    }
});

window.sendOpMessage = () => window.sendWhatsappMessage();

window.sendWhatsappMessage = async () => {
    const sendBtn = document.getElementById('waSendBtn') || document.querySelector('#whatsappMessageModal .wa-send-btn');
    const msgInput = document.getElementById('msgContent');
    if (!msgInput) return;

    if (isSendingWaMessage || (sendBtn && sendBtn.disabled)) return;

    const msg = msgInput.value.trim();
    if (msg.length < 2) {
        window.showWaInlineNotice('Lütfen göndermek istediğiniz mesajı yazınız.', 'warn', 2800);
        msgInput.focus();
        return;
    }

    window.triggerFeedback();
    window.hideWaInlineNotice();
    isSendingWaMessage = true;

    // Mesaj alanını hemen temizle ve butonu kilitle
    msgInput.value = "";
    msgInput.style.height = 'auto';
    if (sendBtn) {
        sendBtn.disabled = true;
        sendBtn.style.opacity = '0.5';
    }

    const chatBody = document.getElementById('waChatBody');
    const bubbleId = 'wa-sent-' + Date.now();
    const timeStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });

    if (chatBody) {
        const bubbleHtml = `
            <div class="wa-message wa-sent" id="${bubbleId}">
                <div class="wa-message-text">${escapeHtml(msg)}</div>
                <div class="wa-message-time">${timeStr} <svg class="wa-tick" viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg></div>
            </div>
        `;
        chatBody.insertAdjacentHTML('beforeend', bubbleHtml);
        chatBody.scrollTop = chatBody.scrollHeight;
    }

    try {
        // 1. Hedef operatör listesini önbellekten anında al (Android'de ağ bekletmesini önle)
        let opsList = Array.isArray(cachedOperatorsList) && cachedOperatorsList.length > 0
            ? [...cachedOperatorsList]
            : ['Admin'];

        if (opsList.length <= 1) {
            try {
                const opsDoc = await Promise.race([
                    db.collection("ayarlar").doc("operators").get(),
                    new Promise(resolve => setTimeout(() => resolve(null), 2000))
                ]);
                if (opsDoc && opsDoc.exists && Array.isArray(opsDoc.data().list)) {
                    opsList = [...opsDoc.data().list];
                    if (!opsList.includes("Admin")) opsList.push("Admin");
                    cachedOperatorsList = [...opsList];
                }
            } catch (err) {
                console.warn("Operatör listesi alınamadı, varsayılan kullanılıyor:", err);
            }
        }

        const trMonths = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
        const now = new Date();
        const dateStr = `${now.getDate()} ${trMonths[now.getMonth()]} ${now.getFullYear()}, ${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')} UTC+3`;

        // 2. Android Firestore yazma optimizasyonu:
        // Benzersiz belge kimliğiyle her iki koleksiyona paralel yaz ve yavaş ağda UI'ı kilitleme.
        const mesajRef = db.collection("mesajlar").doc();
        const messageRef = db.collection("messages").doc();

        const writeAllPromise = Promise.all([
            mesajRef.set({
                isim: "Sahadan Bildirim",
                gonderen: "Sahadan Bildirim",
                sender: "Sahadan Bildirim",
                mesaj: msg,
                text: msg,
                tarih: dateStr,
                timestamp: firebase.firestore.FieldValue.serverTimestamp(),
                metin: msg,
                hedefKullanicilar: opsList,
                oku: [],
                "olusturulma tarihi": firebase.firestore.FieldValue.serverTimestamp()
            }),
            messageRef.set({
                sender: "Sahadan Bildirim",
                text: msg,
                targetUsers: opsList,
                readBy: [],
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            })
        ]);

        const writeResult = await Promise.race([
            writeAllPromise.then(() => 'saved'),
            new Promise(resolve => setTimeout(() => resolve('queued'), 5000))
        ]);

        writeAllPromise.catch(bgErr => {
            console.error("Arka plan mesaj senkronizasyon hatası:", bgErr);
        });

        // Çift mavi tik güncellemesi
        const sentEl = document.getElementById(bubbleId);
        if (sentEl) {
            const tickEl = sentEl.querySelector('.wa-tick');
            if (tickEl) {
                tickEl.outerHTML = '<svg class="wa-tick" viewBox="0 0 24 24" width="14" height="14" stroke="#53bdeb" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 6 7 17 2 12"></polyline><polyline points="22 10 11 21 7 17"></polyline></svg>';
            }
        }

        const confirmText = writeResult === 'queued'
            ? 'Mesajınız gönderim sırasına alındı ve bağlantı sağlandığında bakım ekibine iletilecektir.'
            : 'Teşekkürler, mesajınız bakım ekibine başarıyla iletildi.';

        window.showWaInlineNotice('Mesajınız iletildi ✓', 'success', 2600);

        // Yanıt balonunu göster ve butonu tekrar aç
        if (chatBody) {
            const typingId = 'typing-reply-' + Date.now();
            chatBody.insertAdjacentHTML('beforeend', `<div class="wa-message wa-received" id="${typingId}"><div class="wa-message-text" style="color:#667781; font-style:italic;">Yazıyor...</div></div>`);
            chatBody.scrollTop = chatBody.scrollHeight;

            const t1 = setTimeout(() => {
                document.getElementById(typingId)?.remove();
                const replyTime = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
                chatBody.insertAdjacentHTML('beforeend', `<div class="wa-message wa-received"><div class="wa-message-text">${confirmText}</div><div class="wa-message-time">${replyTime}</div></div>`);
                chatBody.scrollTop = chatBody.scrollHeight;

                const t2 = setTimeout(() => {
                    // Kullanıcı yeni bir mesaj yazmaya başlamadıysa modalı kapat
                    const currentVal = document.getElementById('msgContent')?.value.trim() || '';
                    if (!currentVal) {
                        window.closeWhatsappModal();
                    }
                }, 2200);
                waActiveTimers.push(t2);
            }, 650);
            waActiveTimers.push(t1);
        }

    } catch (e) {
        console.error("Mesaj gönderme hatası:", e);
        window.showWaInlineNotice('Mesaj gönderilemedi. İnternet bağlantınızı kontrol edip tekrar deneyin.', 'error', 4500);
        // Kullanıcının yazdığı mesajı kaybetmemesi için kutuya geri koy
        if (msgInput && !msgInput.value) {
            msgInput.value = msg;
        }
    } finally {
        isSendingWaMessage = false;
        if (sendBtn) {
            sendBtn.disabled = false;
            sendBtn.style.opacity = '1';
        }
    }
};

// ==========================================================================
// Usta Asistan Canlı Açılış Tanıtım Turu (Spotlight Guided Tour)
// ==========================================================================
window.tourSteps = [
    {
        targetId: 'navBtnBoard',
        badge: 'Tanıtım 1 / 2',
        pulseClass: 'tour-pulse-board',
        miniSpeech: '🛠️ Arıza Listesi Burada!',
        speech: '🛠️ Bakın! Buradaki "Arıza Listele" butonuna tıklayarak fabrikanın açık arızalarını görebilir ve takip edebilirsiniz.',
        btnText: 'Sonraki ➔'
    },
    {
        targetId: 'navBtnMessage',
        badge: 'Tanıtım 2 / 2',
        pulseClass: 'tour-pulse-message',
        miniSpeech: '💬 Bakım Mesaj / Öneri!',
        speech: '💬 Yanındaki "Bakım Mesaj" butonundan ise bakım ekibimize öneri, şikayet veya doğrudan mesaj yazabilirsiniz.',
        btnText: 'Forma Başla 🚀'
    }
];

let currentTourIndex = 0;
let tourAutoTimer = null;

window.flyMascotToButton = function(buttonEl) {
    const mascot = document.getElementById('mascotRobot');
    const miniSpeech = document.getElementById('flyingMiniSpeech');
    if (!mascot || !buttonEl) return;

    // Masayı ve buton konumunu doğru hesapla
    const prevTransform = mascot.style.transform;
    mascot.style.transition = 'none';
    mascot.style.transform = 'none';
    const baseRect = mascot.getBoundingClientRect();
    mascot.style.transform = prevTransform;
    void mascot.offsetHeight; // Reflow tetikle

    const btnRect = buttonEl.getBoundingClientRect();
    const isMobile = window.innerWidth <= 640;

    // Robotun butonun altına tam ve güvenli konumlanması (ekrandan taşmayı önler)
    const mascotWidth = baseRect.width || (isMobile ? 56 : 96);
    const minCenterX = (mascotWidth / 2) + 10;
    const maxCenterX = window.innerWidth - (mascotWidth / 2) - 10;

    // Kolu yukarı doğru baktığı için butonu tam işaret edecek hafif ofset
    const offsetAim = isMobile ? 6 : 14;
    let desiredCenterX = (btnRect.left + (btnRect.width / 2)) - offsetAim;
    desiredCenterX = Math.max(minCenterX, Math.min(maxCenterX, desiredCenterX));

    const currentCenterX = baseRect.left + (baseRect.width / 2);
    const deltaX = desiredCenterX - currentCenterX;

    // Butonun hemen altında, butonu asla kapatmayacak güvenli dikey mesafe
    const gapBelowBtn = isMobile ? 12 : 16;
    const desiredTopY = btnRect.bottom + gapBelowBtn;
    const deltaY = desiredTopY - baseRect.top;

    mascot.classList.add('mascot-flying');
    mascot.style.transition = 'transform 0.95s cubic-bezier(0.25, 1, 0.5, 1)';
    mascot.style.transform = `translate3d(${deltaX}px, ${deltaY}px, 0) scale(${isMobile ? 1.04 : 1.08})`;

    // Mini konuşma balonunun ekrandan taşmasını engelle:
    // Eğer robot ekranın sağ yarısındaysa balon robotun solunda açılır; solundaysa sağında açılır.
    if (miniSpeech) {
        if (desiredCenterX > window.innerWidth * 0.52) {
            miniSpeech.classList.add('speech-left');
            miniSpeech.classList.remove('speech-right');
        } else {
            miniSpeech.classList.add('speech-right');
            miniSpeech.classList.remove('speech-left');
        }
    }
};

window.flyMascotHome = function() {
    const mascot = document.getElementById('mascotRobot');
    const speechCard = document.getElementById('tourSpeechCard');
    if (speechCard) speechCard.classList.add('hidden');

    if (mascot) {
        mascot.style.transition = 'transform 0.9s cubic-bezier(0.34, 1.25, 0.64, 1)';
        mascot.style.transform = 'translate3d(0, 0, 0) scale(1)';
        setTimeout(() => {
            mascot.classList.remove('mascot-flying');
            mascot.style.transition = '';
            mascot.style.transform = '';
        }, 920);
    }
};

window.startOnboardingTour = function(force = false) {
    // Asistan ve tanıtım turu kullanıcı talebiyle kaldırıldı
    return;
};

window.showTourStep = function(index) {
    if (tourAutoTimer) clearTimeout(tourAutoTimer);

    // Önceki buton vurgularını temizle
    document.querySelectorAll('.tour-spotlight-active').forEach(el => {
        el.classList.remove('tour-spotlight-active', 'tour-pulse-board', 'tour-pulse-message');
    });

    const step = window.tourSteps[index];
    if (!step) {
        window.finishTour();
        return;
    }

    currentTourIndex = index;
    const targetEl = document.getElementById(step.targetId);
    const speechCard = document.getElementById('tourSpeechCard');
    const speechText = document.getElementById('tourSpeechText');
    const badgeEl = document.getElementById('tourStepBadge');
    const nextBtn = document.getElementById('tourBtnNext');
    const dot0 = document.getElementById('tourDot0');
    const dot1 = document.getElementById('tourDot1');

    if (badgeEl) badgeEl.textContent = step.badge;
    if (speechText) speechText.textContent = step.speech;
    if (nextBtn) {
        const span = nextBtn.querySelector('span') || nextBtn;
        span.textContent = step.btnText;
    }

    if (dot0 && dot1) {
        dot0.classList.toggle('active', index === 0);
        dot1.classList.toggle('active', index === 1);
    }

    if (targetEl) {
        targetEl.classList.add('tour-spotlight-active', step.pulseClass);
        // Usta Asistan butonun altına uçar
        window.flyMascotToButton(targetEl);

        // Canlı konuşma kartını Usta Asistan'ın hemen altına yerleştir
        if (speechCard) {
            speechCard.classList.remove('hidden');
            const btnRect = targetEl.getBoundingClientRect();
            const isMobile = window.innerWidth <= 640;
            const cardWidth = Math.min(360, window.innerWidth - 24);
            const targetCenterX = btnRect.left + (btnRect.width / 2);
            
            let cardLeft = targetCenterX - (cardWidth / 2);
            cardLeft = Math.max(12, Math.min(window.innerWidth - cardWidth - 12, cardLeft));

            const mascotHeight = isMobile ? 56 : 96;
            const gapBelowBtn = isMobile ? 12 : 16;
            const cardTop = btnRect.bottom + gapBelowBtn + mascotHeight + 14;

            speechCard.style.left = `${cardLeft}px`;
            speechCard.style.top = `${cardTop}px`;
            speechCard.style.width = `${cardWidth}px`;

            const arrowX = targetCenterX - cardLeft;
            const clampedArrowX = Math.max(18, Math.min(cardWidth - 18, arrowX));
            speechCard.style.setProperty('--speech-arrow-left', `${clampedArrowX}px`);
        }
    }

    // 5.5 saniye sonra otomatik diğer adıma geç
    tourAutoTimer = setTimeout(() => {
        window.nextTourStep();
    }, 5500);
};

window.nextTourStep = function() {
    if (currentTourIndex + 1 < window.tourSteps.length) {
        window.showTourStep(currentTourIndex + 1);
    } else {
        window.finishTour();
    }
};

window.skipTour = function() {
    window.finishTour();
};

window.finishTour = function() {
    if (tourAutoTimer) clearTimeout(tourAutoTimer);

    // Buton vurgularını temizle
    document.querySelectorAll('.tour-spotlight-active').forEach(el => {
        el.classList.remove('tour-spotlight-active', 'tour-pulse-board', 'tour-pulse-message');
    });

    const speechCard = document.getElementById('tourSpeechCard');
    if (speechCard) speechCard.classList.add('hidden');

    document.body.classList.remove('tour-mode-active');

    // Usta Asistan yerine uçar ve iniş yapar
    window.flyMascotHome();

    // Usta Asistan 1. adıma dönsün ve giriş karşılama balonu açılsın
    setTimeout(() => {
        if (window.updateAssistantStep) {
            window.updateAssistantStep(1);
        } else {
            const bubbleText = document.getElementById('assistantBubbleText');
            if (bubbleText) {
                bubbleText.textContent = "Merhaba! 👋 Ben Usta Asistan. Arıza kaydı açmak için lütfen adınızı ve soyadınızı giriniz.";
            }
        }
        const isMobile = window.innerWidth <= 640 || ('ontouchstart' in window);
        const nameInput = document.getElementById('userName');
        if (!isMobile && nameInput) {
            nameInput.focus();
        }
    }, 920);
};

// Sayfa açıldığında başlangıç odağı
const onReadyFocus = () => {
    const isMobile = window.innerWidth <= 640 || ('ontouchstart' in window);
    const nameInput = document.getElementById('userName');
    if (!isMobile && nameInput) {
        nameInput.focus();
    }
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', onReadyFocus);
} else {
    onReadyFocus();
}




