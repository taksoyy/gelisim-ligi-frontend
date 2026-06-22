import React, { useState, useEffect } from 'react';
import { Trophy, Star, Plus, CheckCircle, Target, Zap, ShieldAlert, History, TrendingUp, Users, Rocket, Trash2, Eraser, RotateCcw, Camera, BrainCircuit, UploadCloud, X } from 'lucide-react';

// Başlangıçta hafızada veri var mı diye kontrol eden yardımcı fonksiyon
const getInitialData = () => {
  const lastUser = localStorage.getItem('oyun_last_logged_in');
  if (lastUser) {
    const savedData = localStorage.getItem(`oyun_data_${lastUser.toLowerCase()}`);
    if (savedData) return JSON.parse(savedData);
  }
  return null;
};

export default function App() {
  const initialData = getInitialData();

  // --- DURUMLAR (STATES) ---
  const [currentUser, setCurrentUser] = useState(initialData?.user || null);
  const [goals, setGoals] = useState(initialData?.goals || []);
  const [completedGoals, setCompletedGoals] = useState(initialData?.completedGoals || []);
  const [friends, setFriends] = useState([]);
  const [timeLeft, setTimeLeft] = useState(''); // Geri Sayım Sayacı
  const [xpBackup, setXpBackup] = useState(null); // Puan geri alma sistemi için yedek

  // --- YAPAY ZEKA DOĞRULAMA STATE'LERİ ---
  const [aiVerification, setAiVerification] = useState(null); // Doğrulanacak görevi tutar {goalId, title}
  const [proofText, setProofText] = useState('');
  const [isAiChecking, setIsAiChecking] = useState(false);

  // Form durumları
  const [registerForm, setRegisterForm] = useState({ username: '', password: '' });
  const [newGoalTitle, setNewGoalTitle] = useState('');
  const fixedXp = 50;

  const [message, setMessage] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const API_BASE_URL = 'https://gelisim-ligi-backend.onrender.com/api';

  // --- ZAMANLAYICI (GERİ SAYIM HESAPLAMA) ---
  const calculateTimeLeft = () => {
    const now = new Date();
    const endOfWeek = new Date();
    endOfWeek.setDate(now.getDate() + (7 - now.getDay())); // Pazar gününe kadar
    endOfWeek.setHours(23, 59, 59, 999);
    const diff = endOfWeek - now;
    if (diff <= 0) return "Süre Bitti";
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    return `${days}g ${hours}s`;
  };

  // --- LİDERLİK TABLOSU VE SAYAÇ GETİRME ---
  useEffect(() => {
    // 1. Liderlik Tablosunu Sunucudan Çek
    const fetchLeaderboard = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/leaderboard/top`);
        if (response.ok) {
          const data = await response.json();
          setFriends(data);
        }
      } catch (error) {
        console.error("Liderlik tablosu çekilemedi:", error);
      }
    };

    fetchLeaderboard();
    const leaderboardInterval = setInterval(fetchLeaderboard, 60000); // Her 1 dakikada güncelle

    // 2. Geri Sayım Sayacını Çalıştır
    setTimeLeft(calculateTimeLeft());
    const timerInterval = setInterval(() => setTimeLeft(calculateTimeLeft()), 60000);

    return () => {
      clearInterval(leaderboardInterval);
      clearInterval(timerInterval);
    };
  }, []);

  // --- YENİ BARAJLARA GÖRE KESİN LİG SINIRLARI ---
  const getLeagueThresholds = (leagueName) => {
    if (!leagueName) return { min: 0, max: 1000 };
    if (leagueName.includes('Bronz')) return { min: 0, max: 1000 };
    if (leagueName.includes('Gümüş')) return { min: 1000, max: 2000 };
    if (leagueName.includes('Altın')) return { min: 2000, max: 4000 };
    if (leagueName.includes('Platinium')) return { min: 4000, max: 8000 };
    return { min: 8000, max: 8000 }; // Elmas
  };

  const thresholds = getLeagueThresholds(currentUser?.currentLeague?.name);
  const currentXp = currentUser?.weeklyXp || 0;
  const progressPercent = Math.min(100, (currentXp / thresholds.max) * 100);

  // --- MÜKEMMEL KAYIT SİSTEMİ (OTOMATİK SENKRONİZASYON) ---
  useEffect(() => {
    if (currentUser) {
      const usernameKey = currentUser.username.toLowerCase();
      const dataPackage = {
        user: currentUser,
        goals: goals,
        completedGoals: completedGoals,
        friends: []
      };
      localStorage.setItem(`oyun_data_${usernameKey}`, JSON.stringify(dataPackage));
      localStorage.setItem('oyun_last_logged_in', usernameKey);
    }
  }, [currentUser, goals, completedGoals]);

  // Geçici Mesaj Gösterici
  const showMessage = (text, type = 'success') => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 3000);
  };

  // 1. Kayıt Ol / Giriş Yap (GERÇEK VERİTABANI MANTIĞI)
  const handleRegister = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    const loginData = {
      username: registerForm.username.trim().toLowerCase(),
      password: registerForm.password
    };

    try {
      // 1. ADIM: Önce Veritabanında Giriş Yapmayı (Login) Dene
      const loginResponse = await fetch(`${API_BASE_URL}/users/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loginData)
      });

      if (loginResponse.ok) {
        // Kullanıcı veritabanında bulundu ve şifre doğru!
        const userData = await loginResponse.json();
        setCurrentUser(userData);
        showMessage('Tekrar hoş geldin, ' + userData.username + '!');
      } else {
        // 2. ADIM: Eğer giriş başarısızsa (kullanıcı yepyeni biriyse), Kayıt Olmayı (Register) Dene
        const registerResponse = await fetch(`${API_BASE_URL}/users/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(loginData)
        });

        if (registerResponse.ok) {
          const newUserData = await registerResponse.json();
          setCurrentUser(newUserData);
          showMessage('Aramıza hoş geldin, ' + newUserData.username + '!');
        } else {
          // Kullanıcı adı veritabanında var ama şifre yanlış girildiyse buraya düşer
          showMessage('Şifreniz yanlış veya sunucu hatası!', 'error');
        }
      }
    } catch (error) {
      console.error("Bağlantı hatası:", error);
      showMessage('Sunucuya bağlanılamadı!', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  // Çıkış Yap
  const handleLogout = () => {
    setCurrentUser(null);
    setGoals([]);
    setCompletedGoals([]);
    setXpBackup(null);
    localStorage.removeItem('oyun_last_logged_in');
  };

  // 2. Yeni Görev Ekleme
  const handleAddGoal = (e) => {
    e.preventDefault();
    if (!newGoalTitle.trim()) return;

    const newGoal = { id: Date.now(), title: newGoalTitle, xpReward: fixedXp };
    setGoals(prev => [...prev, newGoal]);
    setNewGoalTitle('');
    showMessage('Yeni görev eklendi!');
  };

  // --- YAPAY ZEKA DOĞRULAMA BAŞLATICI ---
  const handleCompleteGoalClick = (goalId, title) => {
    setAiVerification({ goalId, title });
    setProofText('');
  };

  // 3. Görevi Tamamlama (AI ONAYINDAN SONRA ÇALIŞIR VEYA BACKEND'E SENKRONİZE EDER)
  const handleAiSubmit = () => {
    if (!proofText.trim()) {
      showMessage('Lütfen görevi yaptığınıza dair kanıt/açıklama girin!', 'warning');
      return;
    }

    setIsAiChecking(true);

    // Yapay Zeka düşünme süresini simüle ediyoruz (2.5 saniye)
    setTimeout(async () => {
      const goalId = aiVerification.goalId;
      const title = aiVerification.title;

      const now = new Date();
      const dateStr = now.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
      const timeStr = now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
      const completedRecord = { id: goalId, title: title, date: dateStr, time: timeStr, xp: fixedXp };

      // Hesaplamaları önden yapıyoruz
      const newWeeklyXp = currentUser.weeklyXp + fixedXp;
      const newTotalXp = currentUser.totalXp + fixedXp;
      let newLevel = currentUser.currentLeague?.level || 1;
      let newLeagueName = currentUser.currentLeague?.name || 'Bronz Lig';

      // Anında Terfi Kontrolü
      let promoted = false;
      while (true) {
        if (newLevel === 1 && newWeeklyXp >= 1000) { newLevel = 2; newLeagueName = 'Gümüş Lig'; promoted = true; }
        else if (newLevel === 2 && newWeeklyXp >= 2000) { newLevel = 3; newLeagueName = 'Altın Lig'; promoted = true; }
        else if (newLevel === 3 && newWeeklyXp >= 4000) { newLevel = 4; newLeagueName = 'Platinium Lig'; promoted = true; }
        else if (newLevel === 4 && newWeeklyXp >= 8000) { newLevel = 5; newLeagueName = 'Elmas Lig'; promoted = true; }
        else break;
      }

      const updatedUser = {
        ...currentUser,
        totalXp: newTotalXp,
        weeklyXp: newWeeklyXp,
        currentLeague: { name: newLeagueName, level: newLevel }
      };

      // --- BACKEND SENKRONİZASYONU ---
      try {
        const response = await fetch(`${API_BASE_URL}/users/update`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatedUser)
        });

        if (response.ok) {
          const backendUserData = await response.json();
          setCurrentUser(backendUserData); // Sunucudan gelen kesinleşmiş veriyi yazıyoruz

          setGoals(prev => prev.filter(g => g.id !== goalId));
          setCompletedGoals(prev => [completedRecord, ...prev]);

          if (promoted) {
             showMessage(`🎉 İnanılmaz! ${newLeagueName}'e Yükseldin! 🏆`, 'success');
          } else {
             showMessage(`AI Onayladı ve Veritabanına Kaydedildi! +${fixedXp} XP 🤖✨`, 'success');
          }
        } else {
          throw new Error("Puan backend'e gönderilemedi.");
        }
      } catch (error) {
        console.error("Veri senkronizasyon hatası:", error);
        // Sunucu hatası durumunda oyunun aksamaması için yerel güncellemeyi koruyoruz
        setCurrentUser(updatedUser);
        setGoals(prev => prev.filter(g => g.id !== goalId));
        setCompletedGoals(prev => [completedRecord, ...prev]);
        showMessage('Puan yerel hafızaya yazıldı (Sunucu senkronizasyon hatası).', 'warning');
      } finally {
        setIsAiChecking(false);
        setAiVerification(null); // Modalı kapat
      }

    }, 2500); // 2.5 saniye bekle
  };

  // 3.5 TÜM GÖREVLERİ AYNI ANDA TAMAMLAMA
  const handleCompleteAllGoals = () => {
    if (goals.length === 0) return;

    const now = new Date();
    const dateStr = now.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
    const timeStr = now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });

    const newCompletedRecords = goals.map(g => ({
      id: g.id,
      title: g.title,
      date: dateStr,
      time: timeStr,
      xp: g.xpReward || fixedXp
    }));

    const totalXpGained = newCompletedRecords.reduce((sum, record) => sum + record.xp, 0);

    setCompletedGoals(prev => [...newCompletedRecords, ...prev]);
    setGoals([]);

    setCurrentUser(prev => {
      const newWeeklyXp = prev.weeklyXp + totalXpGained;
      const newTotalXp = prev.totalXp + totalXpGained;
      let newLevel = prev.currentLeague?.level || 1;
      let newLeagueName = prev.currentLeague?.name || 'Bronz Lig';

      let promoted = false;
      while (true) {
        if (newLevel === 1 && newWeeklyXp >= 1000) { newLevel = 2; newLeagueName = 'Gümüş Lig'; promoted = true; }
        else if (newLevel === 2 && newWeeklyXp >= 2000) { newLevel = 3; newLeagueName = 'Altın Lig'; promoted = true; }
        else if (newLevel === 3 && newWeeklyXp >= 4000) { newLevel = 4; newLeagueName = 'Platinium Lig'; promoted = true; }
        else if (newLevel === 4 && newWeeklyXp >= 8000) { newLevel = 5; newLeagueName = 'Elmas Lig'; promoted = true; }
        else break;
      }

      if (promoted) {
         showMessage(`🎉 Efsanevi başarı! ${newLeagueName}'e Yükseldin! 🏆`, 'success');
      } else {
         showMessage(`Harika! ${goals.length} görev tamamlandı, ${totalXpGained} XP kazandın! 🚀`, 'success');
      }

      return {
        ...prev,
        totalXp: newTotalXp,
        weeklyXp: newWeeklyXp,
        currentLeague: { name: newLeagueName, level: newLevel }
      };
    });
  };

  const deductXpAndCheckDemotion = (xpToDeduct) => {
    setCurrentUser(prev => {
      const newWeeklyXp = Math.max(0, prev.weeklyXp - xpToDeduct);
      const newTotalXp = Math.max(0, prev.totalXp - xpToDeduct);
      let newLevel = prev.currentLeague?.level || 1;
      let newLeagueName = prev.currentLeague?.name || 'Bronz Lig';

      let demoted = false;
      while (true) {
          if (newLevel === 5 && newWeeklyXp < 8000) { newLevel = 4; newLeagueName = 'Platinium Lig'; demoted = true; }
          else if (newLevel === 4 && newWeeklyXp < 4000) { newLevel = 3; newLeagueName = 'Altın Lig'; demoted = true; }
          else if (newLevel === 3 && newWeeklyXp < 2000) { newLevel = 2; newLeagueName = 'Gümüş Lig'; demoted = true; }
          else if (newLevel === 2 && newWeeklyXp < 1000) { newLevel = 1; newLeagueName = 'Bronz Lig'; demoted = true; }
          else break;
      }

      if (demoted) {
         showMessage(`XP azaldığı için ${newLeagueName}'e düştün! 🔻`, 'error');
      } else {
         showMessage(`İşlem geri alındı. -${xpToDeduct} XP kaybedildi.`, 'warning');
      }

      return {
        ...prev,
        totalXp: newTotalXp,
        weeklyXp: newWeeklyXp,
        currentLeague: { name: newLeagueName, level: newLevel }
      };
    });
  };

  const handleDeleteCompletedGoal = (recordId, xpReward) => {
    const goalToRestore = completedGoals.find(r => r.id === recordId);
    if (goalToRestore) {
      setGoals(prev => [...prev, { id: goalToRestore.id, title: goalToRestore.title, xpReward: goalToRestore.xp }]);
    }
    setCompletedGoals(prev => prev.filter(r => r.id !== recordId));
    deductXpAndCheckDemotion(xpReward);
  };

  const handleDeleteAllCompletedGoals = () => {
    if (completedGoals.length === 0) return;
    const totalXpToDeduct = completedGoals.reduce((sum, goal) => sum + (goal.xp || fixedXp), 0);
    setCompletedGoals([]);
    deductXpAndCheckDemotion(totalXpToDeduct);
  };

  const handleWipePoints = () => {
    if (!currentUser) return;
    setXpBackup({
      totalXp: currentUser.totalXp,
      weeklyXp: currentUser.weeklyXp,
      currentLeague: currentUser.currentLeague
    });
    setCurrentUser(prev => ({
      ...prev,
      totalXp: 0,
      weeklyXp: 0,
      currentLeague: { name: 'Bronz Lig', level: 1 }
    }));
    showMessage('Tüm puanlar sıfırlandı ve Bronz Lige dönüldü!', 'warning');
  };

  const handleRestorePoints = () => {
    if (!currentUser || !xpBackup) return;
    setCurrentUser(prev => ({
      ...prev,
      totalXp: xpBackup.totalXp,
      weeklyXp: xpBackup.weeklyXp,
      currentLeague: xpBackup.currentLeague
    }));
    setXpBackup(null);
    showMessage('Puanlar ve lig başarıyla geri yüklendi!', 'success');
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setCurrentUser(prev => ({ ...prev, profilePicture: reader.result }));
        showMessage('Profil resmi güncellendi!', 'success');
      };
      reader.readAsDataURL(file);
    }
  };

  // --- EKRAN ÇİZİMLERİ (RENDER) ---

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="bg-slate-800 p-8 rounded-2xl shadow-2xl max-w-md w-full border border-slate-700">
          <div className="text-center mb-8">
            <div className="bg-indigo-500 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg shadow-indigo-500/30">
              <Trophy size={32} className="text-white" />
            </div>
            <h1 className="text-3xl font-extrabold text-white mb-2">Gelişim Ligi</h1>
            <p className="text-slate-400">Görevleri tamamla, seviye atla, ligin şampiyonu ol!</p>
          </div>

          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Kullanıcı Adı</label>
              <input
                type="text"
                required
                className="w-full bg-slate-700 border border-slate-600 rounded-lg px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                value={registerForm.username}
                onChange={e => setRegisterForm({...registerForm, username: e.target.value})}
                placeholder="Kahraman ismini gir"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Şifre</label>
              <input
                type="password"
                required
                className="w-full bg-slate-700 border border-slate-600 rounded-lg px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                value={registerForm.password}
                onChange={e => setRegisterForm({...registerForm, password: e.target.value})}
                placeholder="••••••••"
              />
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3.5 px-4 rounded-lg transition-colors flex justify-center items-center gap-2 mt-6 disabled:opacity-50 text-lg shadow-lg shadow-indigo-600/30"
            >
              {isLoading ? 'Bağlanıyor...' : 'Giriş Yap / Kayıt Ol'} <Zap size={20} />
            </button>
          </form>

          {message && (
             <div className={`mt-4 p-3 rounded-lg text-sm flex items-center gap-2 ${
               message.type === 'error' ? 'bg-red-500/20 text-red-300' :
               message.type === 'warning' ? 'bg-amber-500/20 text-amber-300' :
               'bg-emerald-500/20 text-emerald-300'
             }`}>
               <ShieldAlert size={16} />
               {message.text}
             </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans pb-12 relative">
      <header className="bg-white shadow-sm border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="text-indigo-600" size={24} />
            <h1 className="font-extrabold text-xl tracking-tight text-slate-900">GelişimLigi</h1>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5 bg-amber-100 text-amber-700 px-3 py-1.5 rounded-full font-bold text-sm shadow-sm">
              <Star size={16} className="fill-amber-500 text-amber-500" />
              {currentUser.totalXp} XP
            </div>
            <button
              onClick={handleLogout}
              className="text-sm font-semibold text-slate-500 hover:text-red-500 transition-colors"
            >
              Çıkış
            </button>
          </div>
        </div>
      </header>

      {message && (
        <div className="fixed top-20 left-1/2 transform -translate-x-1/2 z-50 animate-bounce">
          <div className={`px-6 py-3 rounded-full shadow-lg font-semibold flex items-center gap-2 ${
            message.type === 'error' ? 'bg-red-500 text-white' :
            message.type === 'warning' ? 'bg-amber-500 text-white' :
            'bg-emerald-500 text-white'
          }`}>
             <CheckCircle size={20} />
             {message.text}
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 mt-8 grid grid-cols-1 xl:grid-cols-4 gap-8">

        {/* SOL KOLON */}
        <div className="xl:col-span-1 space-y-6">
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 text-center relative overflow-hidden">
             <div className="relative w-24 h-24 mx-auto mb-3 group">
               {currentUser.profilePicture ? (
                 <img src={currentUser.profilePicture} alt="Profil" className="w-24 h-24 rounded-full object-cover border-4 border-indigo-100 shadow-inner" />
               ) : (
                 <div className="w-24 h-24 bg-gradient-to-tr from-indigo-500 to-purple-500 rounded-full flex items-center justify-center shadow-inner border-4 border-indigo-100">
                   <span className="text-4xl text-white font-black">{currentUser.username.charAt(0).toUpperCase()}</span>
                 </div>
               )}
               <label className="absolute inset-0 flex items-center justify-center bg-black/40 text-white rounded-full opacity-0 group-hover:opacity-100 cursor-pointer transition-opacity" title="Profil Resmini Değiştir">
                 <Camera size={24} />
                 <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
               </label>
             </div>
             <h2 className="text-xl font-bold text-slate-800">@{currentUser.username}</h2>
             <div className="grid grid-cols-2 gap-4 border-t border-slate-100 pt-5 mt-4">
               <div>
                 <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider mb-1">Haftalık XP</p>
                 <p className="text-2xl font-black text-indigo-600">{currentUser.weeklyXp}</p>
               </div>
               <div>
                 <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider mb-1">Seri (Gün)</p>
                 <p className="text-2xl font-black text-orange-500">{currentUser.streakCount} 🔥</p>
               </div>
             </div>
             <div className="mt-5 flex gap-2 justify-center border-t border-slate-100 pt-4">
               <button onClick={handleWipePoints} className="flex-1 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-xs font-bold py-2 px-3 rounded-lg transition-colors flex items-center justify-center gap-1">
                 <Eraser size={14} /> Puanları Sil
               </button>
               {xpBackup && (
                 <button onClick={handleRestorePoints} className="flex-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold py-2 px-3 rounded-lg transition-colors flex items-center justify-center gap-1 shadow-sm">
                   <RotateCcw size={14} /> Geri Al
                 </button>
               )}
             </div>
          </div>

          <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl shadow-md p-6 text-white relative">
            <div className="flex items-center gap-3 mb-4">
              <TrendingUp className="text-amber-400" size={24} />
              <h3 className="font-bold text-lg">Lig Durumu</h3>
            </div>
            <div className="bg-slate-700/50 rounded-xl p-4 mb-4 border border-slate-600">
              <p className="text-xs text-slate-400 font-semibold uppercase tracking-widest mb-1">Mevcut Ligin</p>
              <p className="text-xl font-black text-amber-400 flex items-center gap-2">
                <Trophy size={20} className="text-amber-400" />
                {currentUser.currentLeague ? currentUser.currentLeague.name : 'Bronz Lig'}
              </p>
            </div>
            <div className="space-y-3">
              <div className="flex justify-between text-xs font-semibold text-slate-400">
                <span>{currentXp} / {thresholds.max} XP (Terfi)</span>
                <span className="text-indigo-300 font-bold bg-indigo-900/50 px-2 py-1 rounded-md flex items-center gap-1">
                  ⏳ {timeLeft}
                </span>
              </div>
              <div className="w-full bg-slate-700 rounded-full h-3 overflow-hidden border border-slate-600 relative">
                <div className="h-3 rounded-full transition-all duration-1000 bg-indigo-500" style={{ width: `${progressPercent}%` }}></div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-md font-bold text-slate-800 flex items-center gap-2">
                <History className="text-slate-500" size={20} />
                Görev Geçmişi
              </h3>
              {completedGoals.length > 0 && (
                <button onClick={handleDeleteAllCompletedGoals} className="text-xs font-bold text-red-500 hover:text-red-600 bg-red-50 hover:bg-red-100 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1">
                  <Trash2 size={14} /> Tümü
                </button>
              )}
            </div>
            <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
              {completedGoals.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-4">Henüz tamamlanmış bir görevin yok.</p>
              ) : (
                completedGoals.map((record, index) => (
                  <div key={index} className="flex gap-3 items-start relative pb-4 border-b border-slate-50 last:border-0 last:pb-0 group">
                    <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0 mt-1">
                      <CheckCircle size={16} className="text-emerald-600" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-slate-700">{record.title}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs font-bold text-amber-600">+{record.xp} XP</span>
                        <span className="text-xs text-slate-400">• {record.date} {record.time}</span>
                      </div>
                    </div>
                    <button onClick={() => handleDeleteCompletedGoal(record.id, record.xp)} className="text-slate-400 hover:text-amber-500 bg-white hover:bg-amber-50 rounded-lg transition-colors p-2 opacity-0 group-hover:opacity-100">
                      <RotateCcw size={16} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* ORTA VE SAĞ KOLONLAR */}
        <div className="xl:col-span-3 space-y-6">
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
            <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
              <Target className="text-indigo-500" />
              Yeni Görev Belirle
            </h2>
            <form onSubmit={handleAddGoal} className="flex flex-col sm:flex-row gap-3">
              <input type="text" placeholder="Örn: 30 dk kitap oku, odayı topla..." className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3.5 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700" value={newGoalTitle} onChange={e => setNewGoalTitle(e.target.value)} />
              <div className="bg-amber-50 border border-amber-200 text-amber-700 font-bold px-4 rounded-xl flex items-center justify-center gap-1 shadow-sm py-3.5 sm:py-0">
                 <Star size={18} className="fill-amber-500" />
                 <span>+{fixedXp} XP</span>
              </div>
              <button type="submit" disabled={isLoading || !newGoalTitle.trim()} className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3.5 rounded-xl font-bold transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
                Ekle <Plus size={20} />
              </button>
            </form>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Görev Listesi (Sol Taraf) */}
            <div>
              <div className="flex items-center justify-between mb-4 px-1">
                <h2 className="text-lg font-bold text-slate-800">Yapılacaklar ({goals.length})</h2>
                {goals.length > 0 && (
                  <button onClick={handleCompleteAllGoals} className="text-xs font-bold text-emerald-600 hover:text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1">
                    <CheckCircle size={14} /> Tümünü Tamamla
                  </button>
                )}
              </div>
              {goals.length === 0 ? (
                <div className="text-center py-16 bg-white border border-slate-200 border-dashed rounded-2xl text-slate-500">
                  <Target size={48} className="mx-auto mb-4 opacity-20 text-indigo-500" />
                  <p className="text-lg font-semibold text-slate-700 mb-1">Görev listen tertemiz!</p>
                  <p className="text-sm">Yukarıdan yeni bir görev ekleyerek gelişmeye devam et.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {goals.map((goal) => (
                    <div key={goal.id} className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 flex items-center justify-between group hover:shadow-md hover:border-indigo-200 transition-all">
                      <div className="flex items-center gap-4">
                        <button
                          onClick={() => handleCompleteGoalClick(goal.id, goal.title)}
                          className="w-7 h-7 flex-shrink-0 rounded-full border-2 border-slate-300 group-hover:border-emerald-500 flex items-center justify-center text-transparent hover:bg-emerald-50 transition-colors"
                          title="Yapay Zeka ile Doğrula"
                        >
                           <CheckCircle size={20} className="group-hover:text-emerald-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </button>
                        <div>
                          <h3 className="font-bold text-slate-800 leading-tight mb-1">{goal.title}</h3>
                          <p className="text-sm text-amber-600 font-bold flex items-center gap-1">
                            <Star size={14} className="fill-amber-500" /> +{fixedXp} XP
                          </p>
                        </div>
                      </div>
                      <button onClick={() => handleCompleteGoalClick(goal.id, goal.title)} className="bg-indigo-50 text-indigo-600 hover:bg-indigo-100 px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors">
                        <BrainCircuit size={14} /> Doğrula
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Sosyal Lig (Liderlik Tablosu) */}
            <div>
              <div className="flex items-center justify-between mb-4 px-1">
                <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  <Users className="text-indigo-500" size={20} />
                  Sosyal Lig (Liderlik Tablosu)
                </h2>
              </div>
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 min-h-[280px]">
                {friends.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-center text-slate-500 space-y-3 py-8">
                    <div className="w-10 h-10 border-4 border-indigo-100 border-t-indigo-500 rounded-full animate-spin"></div>
                    <p className="text-sm font-medium">Liderler yükleniyor...</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {friends.map((player, index) => (
                      <div key={player.id || index} className={`flex items-center justify-between p-3 rounded-xl border transition-all hover:scale-[1.02] ${
                        index === 0 ? 'bg-amber-50 border-amber-200' :
                        index === 1 ? 'bg-slate-50 border-slate-200' :
                        index === 2 ? 'bg-orange-50 border-orange-200' :
                        'bg-white border-slate-100 hover:border-indigo-100'
                      }`}>
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm shadow-sm ${
                            index === 0 ? 'bg-gradient-to-br from-amber-300 to-amber-500 text-white' :
                            index === 1 ? 'bg-gradient-to-br from-slate-300 to-slate-400 text-white' :
                            index === 2 ? 'bg-gradient-to-br from-orange-300 to-orange-500 text-white' :
                            'bg-slate-100 text-slate-500'
                          }`}>
                            {index + 1}
                          </div>
                          <div>
                            <p className="font-bold text-slate-800 text-sm">@{player.username}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-black text-indigo-600 text-sm flex items-center gap-1">
                            {player.weeklyXp} <Star size={12} className="fill-indigo-500" />
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

          </div>
        </div>
      </main>

      {/* --- YAPAY ZEKA DOĞRULAMA MODALU (POP-UP) --- */}
      {aiVerification && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
            <div className="bg-indigo-600 p-4 flex justify-between items-center text-white">
              <div className="flex items-center gap-2 font-bold">
                <BrainCircuit size={20} />
                Yapay Zeka Doğrulaması
              </div>
              {!isAiChecking && (
                <button onClick={() => setAiVerification(null)} className="text-white/80 hover:text-white transition-colors">
                  <X size={20} />
                </button>
              )}
            </div>

            <div className="p-6">
              {isAiChecking ? (
                <div className="flex flex-col items-center justify-center py-8">
                  <div className="relative mb-6">
                    <div className="absolute inset-0 bg-indigo-500 rounded-full blur animate-ping opacity-20"></div>
                    <BrainCircuit size={48} className="text-indigo-600 animate-pulse relative z-10" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-800 mb-2">Yapay Zeka İnceliyor...</h3>
                  <p className="text-sm text-slate-500 text-center">Kanıtınız analiz ediliyor, lütfen bekleyin.</p>
                </div>
              ) : (
                <>
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mb-5">
                    <p className="text-xs font-semibold text-slate-400 uppercase mb-1">GÖREV</p>
                    <p className="text-sm font-bold text-slate-800">{aiVerification.title}</p>
                  </div>

                  <p className="text-sm text-slate-600 mb-3 font-medium">Lütfen bu görevi tamamladığınıza dair kısa bir açıklama veya kanıt girin:</p>

                  <textarea
                    className="w-full bg-white border border-slate-300 rounded-xl p-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent mb-4 resize-none h-24"
                    placeholder="Örn: 30 sayfa kitap okudum, notlarımı aldım..."
                    value={proofText}
                    onChange={(e) => setProofText(e.target.value)}
                  ></textarea>

                  <div className="flex gap-3">
                    <button
                      onClick={() => setAiVerification(null)}
                      className="flex-1 px-4 py-2.5 rounded-xl font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors text-sm"
                    >
                      İptal
                    </button>
                    <button
                      onClick={handleAiSubmit}
                      className="flex-1 px-4 py-2.5 rounded-xl font-bold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2 text-sm shadow-md shadow-indigo-600/20"
                    >
                      Kanıtı Gönder <UploadCloud size={16} />
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <style dangerouslySetInnerHTML={{__html: `
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: #f1f5f9; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #94a3b8; }
      `}} />
    </div>
  );
}