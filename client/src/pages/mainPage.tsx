import { useEffect, useState } from 'react';
import Select, { createFilter } from 'react-select';
import { useNavigate } from 'react-router-dom';
import styles from './main.module.css';
import { publicKey, urlBase64ToUint8Array } from './signup';
import { logger } from '../../../logger.ts';
interface Settings{
    userName: string,
    border: string,
    city: string,
    days: string[],
    timeFrom: string,
    timeTo: string,
    notificationTime: string,
}
interface Cities{
  _id: string;
  ja: string;
  en: string;
}
interface CityOption {
  value: string,
  label: string,
  en: string,
}
const MainPage = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const initialSettings: Settings = {
    userName: '',
    border: '',
    city: '',
    days: [],
    timeFrom: '',
    timeTo: '',
    notificationTime: '',
  };
  const [settingValues, setSettingValues] = useState(initialSettings);
  const [editingValues, setEditingValues] = useState(initialSettings);
  const [cities, setCities] = useState<Cities[]>([]);
  const [isSettingModalOpen, setIsSettingModalOpen] = useState(false);
  const [isAccountModalOpen, setisAccountModalOpen] = useState(false);
  const daysOfWeek = ['日','月','火','水','木','金','土'];
  //const [selectedDays, setSelectedDays] = useState([]);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const response = await fetch('/api/check-auth');
        if (!response.ok) throw new Error('未認証、またはトークン無効');
        setLoading(false);
      } catch (err) {
        navigate('/login');
      }
    };

    checkAuth();
  }, [navigate]);

  useEffect(() => {
    if (loading) return;
    const getSetting = async () => {
      try {
        const response = await fetch('/api/users/setting-data', {
          method: 'GET',
          credentials: 'include',
        });
        if (!response.ok) {
           const data = await response.json();
            alert(data.message);
        } else {
          
          const setting = await response.json();
          if(!setting.city){

            setSettingValues({
              ...settingValues,
              userName: setting.userName,
            });
            setEditingValues({
              ...editingValues,
              userName: setting.userName,
            });
            alert('通知設定を入力してください ' + setting.userName + 'さん');

            setIsSettingModalOpen(true);

          } else{
            setSettingValues({
              ...settingValues,
              userName: setting.userName,
              border: setting.border,
              city: setting.city,
              days: setting.days,
              timeFrom: setting.timeFrom,
              timeTo: setting.timeTo,
              notificationTime: setting.notificationTime,
            });
          }
        }
      } catch (err) {
        if(err instanceof Error) alert(err.message);
      }
    };

    const getCities = async () =>{
      try{
        const response = await fetch('/api/cities', {
          method: 'GET',
          credentials: 'include',
        });
        
        if(!response.ok){
          const data = await response.json();
          logger.error({data}, '都市データ取得失敗');
        } else{
          const data = await response.json();
          setCities(data);
        }
      } catch (err) {
        logger.error({err}, '都市データ取得失敗');
      }
    };

  const syncSubscription = async () => {
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        alert('このブラウザは Service Worker / Push に未対応です');
        return;
      }

      // 1. 登録がなければ登録する(returnしない)
      let registration = await navigator.serviceWorker.getRegistration();
      if (!registration) {
        registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
        alert('Service Worker の登録に成功');
      }

      // 2. active になるまで待つ
      registration = await navigator.serviceWorker.ready;

      // 3. 通知許可の確認
      if (Notification.permission !== 'granted') {
        alert(`通知が許可されていません (${Notification.permission})`);
        return;
      }

      // 4. 購読がなければ新規作成
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
        alert('新しい Subscription を作成しました');
      }

      // 5. DBを上書き
      const response = await fetch('/api/users/subscription', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription: subscription.toJSON() }),
        credentials: 'include',
      });
      if (!response.ok) {
        throw new Error(`通知鍵の更新に失敗しました (${response.status})`);
      }
    } catch (err) {
      alert(`通知鍵の更新エラー: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

    getSetting();
    getCities();
    syncSubscription();
  }, [loading]);

  if (loading) {
    return <div>🐋 認証確認中 🐋</div>;
  }

  const editSetting = () => {
    setEditingValues(settingValues);
    setIsSettingModalOpen(true);
  };

  const updateAccount = async () => {
    const response  = await fetch('/api/users/user-data',{
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json'},
      body: JSON.stringify(editingValues),
      credentials: 'include',
    });
    if(!response.ok){
      const data = await response.json();
      alert(data.message);
    } else {
      setSettingValues(editingValues);
      cancelAccount();
      alert('アカウント設定を更新しました');
    }
  };
  const updateSetting = async () => {

    const response = await fetch('/api/users/setting-data', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editingValues),
      credentials: 'include',
    });

    if(!response.ok){
      const data = await response.json();
      alert(data.message);
    } else {    
      setSettingValues(editingValues);
      cancelSetting();
      alert('通知設定を更新しました\n設定した閾値以上の予報があれば通知時刻にお知らせします');
    }
  };
  const cancelSetting = () => {
    setIsSettingModalOpen(false);
  };
  const editAccount = () => {
    setEditingValues(settingValues);
    setisAccountModalOpen(true);
  };
  const cancelAccount = () => {
    setisAccountModalOpen(false);
  };
  const deleteAccount = async () => {
    if(confirm('アカウントを削除します。よろしいですか？')){
      const response = await fetch('/api/users/account', {
        method: 'DELETE',
        headers: {'Content-Type': 'application/json'},
        credentials: 'include',
      });
      if(response.ok){
        alert('アカウントを削除しました');
      } else {
        const data = await response.json();
        alert(data);
      }
      cancelAccount();
    }
  };
  const cityOptions: CityOption[] = cities.map(c =>({
    value: c._id,
    label: c.ja,
    en: c.en,
  }));

  const getJapaneseCity = () =>{
    const city = cities.find(c => c._id === settingValues.city);
    return city? city.ja: '指定なし';
  };
  const changeBorder = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val: string  = e.target.value;
    setEditingValues({...editingValues, border: val});
  };
  const changeUserName = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setEditingValues({...editingValues, userName: val});
  };
  const toggleDays = (e: React.MouseEvent<HTMLButtonElement>) => {
    const val: string = e.currentTarget.value;

    if(editingValues.days.includes(val)){
      const filteredDays = editingValues.days.filter(d => d !== val);
      setEditingValues({...editingValues, days: filteredDays});
    } else{
      const selectedDays = [...editingValues.days, val];
      setEditingValues({...editingValues, days: selectedDays})
    }
  };

  const displayDays = () => {
    switch(settingValues.days.length){
      case 0:
        return '指定なし';
      case 7:
        return '毎日';
      default:
        const result: string = settingValues.days.join('');
        return result;
    }
  };
  const generatePercent = () =>{
    const percents = [''];
    for(let i = 10; i <= 100; i += 10){
      percents.push(String(i));
    }
    return percents;
  };
  //isOnlyHour: true => 1時間刻み　false => 30刻み
  const generateTimes = (isOnlyHour: boolean) =>{
    const times = [''];
    if(isOnlyHour){
      for(let h = 0; h < 24; h++){
        times.push(`${String(h).padStart(2, '0')}:00`);
      }
    } else {
      for(let h = 0; h < 24; h++){
        for(let m = 0; m < 60; m += 30){
          times.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
        }
      }
    }
     return times;
  };
  const percentOptions = generatePercent();
  const timeOptionsHours = generateTimes(true);
  const timeOptionsHalfHours = generateTimes(false);

  const changeTimeFrom = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if(val !== editingValues.timeTo){
      setEditingValues({...editingValues, timeFrom: val});
    } else {
      alert('終了時間と同じ値は設定できません');
    }
  };
  const changeTimeTo = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if(val !== editingValues.timeFrom){
      setEditingValues({...editingValues, timeTo: val});
    } else{
      alert('開始時間と同じ値は設定できません');
    }
  };
  const changeNotificationTime = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setEditingValues({...editingValues, notificationTime: val});
  };
  
  return (
    <>
      <div className={styles.container}>
        {settingValues.userName}さんの通知設定
        <div className={styles.parameterGroup}>
          <div className={styles.parameter}>
            降水確率：{settingValues.border} %以上
          </div>
          <div className={styles.parameter}>エリア：{getJapaneseCity()}</div>
          <div className={styles.parameter}>
            曜日：{displayDays()}
          </div>
          <div className={styles.parameter}>
            時間：{settingValues.timeFrom} 〜 {settingValues.timeTo}
          </div>
          <div className={styles.parameter}>
            通知時刻：{settingValues.notificationTime}
          </div>
        </div>
        <div className={styles.buttonArea}>
          <button className={styles.settingButton} onClick={editSetting}>
            通知設定
          </button>
          <button className={styles.settingButton} onClick={editAccount}>
            アカウント
          </button>
        </div>
      </div>

      <div id="modalSetting" className={isSettingModalOpen ? styles.modalSetting : styles.hidden}>
        <form>
          <div className={styles.uiForm}>
            <label>降水確率</label>
            <select
              value={editingValues.border}
              onChange={(e) =>changeBorder(e)}
            >
              {percentOptions.map((o) => (
                <option key={o} value={o}>
                {o}
                </option>
              ))}
            </select> %以上
          </div>
          <div className={styles.uiForm}>
          <label>エリア</label>
            <Select
              className={styles.cityListbox}
              options={cityOptions}
              value={cityOptions.find(opt => opt.value === editingValues.city)}
              onChange={(selectedOption) => {
                setEditingValues({...editingValues, city: selectedOption? selectedOption.value: ''});
              }}
              filterOption={createFilter<CityOption>({
                stringify: (option) => `${option.label} ${option.data.en}`,
              })}
              placeholder="都市を入力"
              isClearable
            />
          </div>
          <div className={styles.uiForm}>
            {daysOfWeek.map(d =>{
              const isSelected = editingValues.days.includes(d);
              return(
                <button 
                key={d} 
                value={d}
                type="button" 
                className={isSelected? styles.selectedDays: styles.nonSelectedDays}
                onClick={(e) =>toggleDays(e)}
                >{d}</button>
            )})}
          </div>
          <div className={styles.uiForm}>
            <div className={styles.timeInput}>
            <label>時間</label>
            <select value={editingValues.timeFrom} onChange={(e) => changeTimeFrom(e)}>
              {timeOptionsHours.map((t) => (
                <option key={t} value={t} className={styles.timeListbox}>
                  {t}
                </option>
              ))}
            </select>
            〜
            <select value={editingValues.timeTo} onChange={(e) => changeTimeTo(e)}>
              {timeOptionsHours.map((t) => (
                <option key={t} value={t} className={styles.timeListbox}>
                  {t}
                </option>
              ))}
            </select>
            </div>
          </div>
          <div className={styles.uiForm}>
            <label>通知時刻</label>
            <select value={editingValues.notificationTime} onChange={(e) => changeNotificationTime(e)}>
              {timeOptionsHalfHours.map((t) => (
                <option key={t} value={t} className={styles.timeListbox}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div className={styles.buttonArea}>
            <button className={styles.updateButton} type="button" onClick={updateSetting}>
              更新
            </button>
            <button className={styles.cancelButton} type="button" onClick={cancelSetting}>
              キャンセル
            </button>
          </div>
        </form>
      </div>
            <div id="modalAccount" className={isAccountModalOpen ? styles.modalAccount : styles.hidden}>
        <form>
          <div className={styles.uiForm}>
            <label>ユーザ名</label>
            <input type="text" value={editingValues.userName} onChange={(e) => changeUserName(e)}>
              
            </input>
          </div>
          <div className={styles.buttonArea}>
            <button className={styles.updateButton} type="button" onClick={updateAccount}>
              更新
            </button>
            <button className={styles.cancelButton} type="button" onClick={cancelAccount}>
              キャンセル
            </button>
            <div>
          </div>
          <button className={styles.deleteButton} type="button" onClick={deleteAccount}>
            アカウント削除
          </button>
          </div>
        </form>
      </div>
      <div
        id="mask"
        className={isSettingModalOpen || isAccountModalOpen? styles.mask : styles.hidden}
      ></div>
    </>
  );
};
export default MainPage;
