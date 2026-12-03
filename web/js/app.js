const statusEl = document.getElementById('status');

function log(msg) {
    statusEl.innerText = msg;
    console.log(msg);
}

async function api(endpoint, method = 'POST', data = {}) {
    try {
        const opts = { method };
        if (method === 'POST') {
            opts.headers = { 'Content-Type': 'application/json' };
            opts.body = JSON.stringify(data);
        }
        const res = await fetch('/api/' + endpoint, opts);
        const json = await res.json();
        // Fallback for undefined message
        if (typeof json.message === 'undefined') {
            json.message = json.success ? '成功' : '未知错误';
        }
        return json;
    } catch (e) {
        log('错误: ' + e.message);
        return { success: false, message: e.message };
    }
}

async function refreshDevices() {
    log('正在刷新设备列表...');
    const res = await api('devices', 'GET');
    const list = document.getElementById('deviceList');
    list.innerHTML = '';
    if (res.success && res.data) {
        if (res.data.length === 0) {
            list.innerHTML = '<li>未找到设备</li>';
        } else {
            res.data.forEach(dev => {
                const li = document.createElement('li');
                li.innerHTML = '<span>' + dev + '</span> <span class="badge">已连接</span>';
                li.onclick = () => selectDevice(dev);
                li.style.cursor = 'pointer';
                if (dev === currentSerial) {
                    li.classList.add('selected'); // Add some visual cue if we had css
                    li.style.fontWeight = 'bold';
                }
                list.appendChild(li);
            });
            
            // Auto-select first device if none selected
            if (!currentSerial && res.data.length > 0) {
                selectDevice(res.data[0]);
            }
        }
        log('设备列表已刷新');
    } else {
        list.innerHTML = '<li>加载设备列表失败</li>';
        log('错误: ' + res.message);
    }
}

let currentSerial = '';
let latencyInterval = null;
let appRefreshToken = 0;

function selectDevice(serial) {
    currentSerial = serial;
    // Auto-fill IP if it looks like an IP
    if (serial.includes(':')) {
        const parts = serial.split(':');
        document.getElementById('deviceIp').value = parts[0];
        if (parts.length > 1) {
            document.getElementById('devicePort').value = parts[1];
        }
    }
    // Update UI to show selected? Already done by refreshDevices onclick
    document.querySelectorAll('#deviceList li').forEach(li => li.classList.remove('selected'));
    // Find the li that was clicked (hard without reference, but refresh rebuilds list)
}

function showTab(tabName, btn) {
    // Determine which group this tab belongs to based on the button's parent
    const parent = btn.parentElement;
    
    // Hide all tab contents THAT BELONG TO THIS GROUP
    // We can assume tab contents are siblings of the parent container or organized by sections
    // But simplistic approach: toggle based on ID prefix
    
    if (tabName === 'connect' || tabName === 'pair') {
        document.getElementById('tab-connect').style.display = 'none';
        document.getElementById('tab-pair').style.display = 'none';
        
        // Remove active class from buttons in this specific group
        parent.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
    } else if (tabName === 'mirror' || tabName === 'game' || tabName === 'custom' || tabName === 'cinema' || tabName === 'app' || tabName === 'ai') {
        const mirrorTab = document.getElementById('tab-mirror');
        if (mirrorTab) mirrorTab.style.display = 'none';
        document.getElementById('tab-game').style.display = 'none';
        document.getElementById('tab-cinema').style.display = 'none';
        document.getElementById('tab-app').style.display = 'none';
        const aiTab = document.getElementById('tab-ai');
        if (aiTab) aiTab.style.display = 'none';
        document.getElementById('tab-custom').style.display = 'none';
        
        // Remove active class from buttons in this specific group
        parent.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
    }
    
    // Show selected
    document.getElementById('tab-' + tabName).style.display = 'block';
    if (btn) btn.classList.add('active');
}

async function connectWireless() {
    const ip = document.getElementById('deviceIp').value;
    const port = document.getElementById('devicePort').value || '5555';
    
    if (!ip) return log('请输入 IP 地址');
    log('正在连接到 ' + ip + ':' + port + '...');
    const res = await api('connect', 'POST', { ip, port });
    if (res.success) {
        log('已连接: ' + res.message);
        refreshDevices();
    } else {
        log('连接失败: ' + res.message);
    }
}

async function pairDevice() {
    const ip = document.getElementById('pairIp').value;
    const port = document.getElementById('pairPort').value;
    const code = document.getElementById('pairCode').value;
    
    if (!ip || !port || !code) return log('请填写完整配对信息');
    
    log(`正在配对 ${ip}:${port}...`);
    const res = await api('pair', 'POST', { ip, port, code });
    if (res.success) {
        log('配对成功: ' + res.message);
        // Auto fill connect IP (port is different usually)
        document.getElementById('deviceIp').value = ip;
        // Switch to connect tab
        // Find the "Wireless Connect" section tabs
        const wirelessTabs = document.querySelector('.section .tabs'); // Assuming first section with tabs is wireless
        if (wirelessTabs) {
            // Deactivate pair tab button
            wirelessTabs.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
            // Activate connect tab button (first one)
            wirelessTabs.querySelector('.tab-btn').classList.add('active');
        }
        
        document.getElementById('tab-connect').style.display = 'block';
        document.getElementById('tab-pair').style.display = 'none';
        
        log('配对成功！IP已自动填入，请在“直接连接”页签输入“无线调试”主界面显示的端口进行连接。');
    } else {
        log('配对失败: ' + res.message);
    }
}

async function refreshApps() {
    if (!currentSerial) return log('请先连接设备');
    log('正在获取应用列表...');
    const list = document.getElementById('appList');
    list.innerHTML = '<option>加载中...</option>';
    const token = ++appRefreshToken;
    const res = await api('apps?serial=' + encodeURIComponent(currentSerial), 'GET');
    list.innerHTML = '';
    
    if (res.success && res.data) {
        if (res.data.length === 0) {
            list.innerHTML = '<option value="">未找到应用</option>';
        } else {
            // Add default empty option
            const defaultOpt = document.createElement('option');
            defaultOpt.value = "";
            defaultOpt.text = "请选择应用...";
            list.appendChild(defaultOpt);

            const optionMap = new Map();
            const packages = [];
            res.data.forEach(app => {
                const opt = document.createElement('option');
                opt.value = app.package;
                opt.text = app.package;
                list.appendChild(opt);
                optionMap.set(app.package, opt);
                packages.push(app.package);
            });

            loadAppNamesIncrementally(packages, optionMap, token);
        }
        log('应用列表已刷新，正在异步加载中文名...');
    } else {
        list.innerHTML = '<option value="">获取失败</option>';
        log('错误: ' + res.message);
    }
}

async function fetchAppNameSilently(pkg) {
    try {
        const res = await fetch('/api/app-name?pkg=' + encodeURIComponent(pkg));
        return await res.json();
    } catch (e) {
        return null;
    }
}

async function loadAppNamesIncrementally(packages, optionMap, token) {
    const concurrency = 8;
    let idx = 0;
    const workers = [];

    for (let i = 0; i < concurrency; i++) {
        workers.push((async () => {
            while (true) {
                if (token !== appRefreshToken) return;
                const current = idx++;
                if (current >= packages.length) return;

                const pkg = packages[current];
                const result = await fetchAppNameSilently(pkg);
                if (!result || token !== appRefreshToken || !result.data) continue;

                const name = (result.data.name || '').trim();
                if (!name || name === pkg) continue;

                const opt = optionMap.get(pkg);
                if (opt) {
                    opt.text = name;
                }
            }
        })());
    }

    await Promise.all(workers);
    if (token === appRefreshToken) {
        log('应用中文名加载完成');
    }
}

async function startLatencyCheck() {
    if (latencyInterval) clearInterval(latencyInterval);
    const displayEl = document.getElementById('latencyDisplay');
    const valueEl = document.getElementById('latencyValue');
    displayEl.style.display = 'inline';
    
    latencyInterval = setInterval(async () => {
        if (!currentSerial) return;
        
        // Don't use api() wrapper because we don't want to log errors to status
        try {
            const res = await fetch(`/api/latency?serial=${currentSerial}`);
            const json = await res.json();
            if (json.success) {
                const ms = json.data;
                valueEl.innerText = ms;
                if (ms < 60) valueEl.style.color = 'green';
                else if (ms < 100) valueEl.style.color = 'orange';
                else valueEl.style.color = 'red';
                // Make font bold
                valueEl.style.fontWeight = 'bold';
            }
        } catch (e) {
            // ignore
        }
    }, 2000);
}

function stopLatencyCheck() {
    if (latencyInterval) clearInterval(latencyInterval);
    latencyInterval = null;
    const displayEl = document.getElementById('latencyDisplay');
    if (displayEl) displayEl.style.display = 'none';
}

async function startScrcpy() {
    // Determine active mode
    const isMirrorMode = document.getElementById('tab-mirror').style.display !== 'none';
    const isGameMode = document.getElementById('tab-game').style.display !== 'none';
    const isCinemaMode = document.getElementById('tab-cinema').style.display !== 'none';
    const isAppMode = document.getElementById('tab-app').style.display !== 'none';
    const isAiMode = document.getElementById('tab-ai') && document.getElementById('tab-ai').style.display !== 'none';
    
    let bitrate, maxFps, maxSize, videoCodec, videoBuffer, audioBuffer, audioBitRate, crop;
    let stayAwake, fullscreen, keepWifiAwake, disableControl, forwardAudio, newDisplay, startApp;
    let directStream, directStreamPort, shortcutMod;
    
    // Reset defaults
    newDisplay = false;
    startApp = "";
    directStream = false;
    directStreamPort = "";
    shortcutMod = "";

    if (isMirrorMode) {
        // Screen Mirroring Mode Presets
        videoCodec = 'h265';
        videoBuffer = '50';
        audioBuffer = ''; 
        audioBitRate = ''; 
        bitrate = '10M';
        maxFps = '60';
        maxSize = '1080';
        crop = '';
        shortcutMod = 'lctrl';

        // Mirror Mode Toggles
        stayAwake = true;
        fullscreen = document.getElementById('mirrorFullscreen').checked;
        keepWifiAwake = document.getElementById('mirrorKeepWifiAwake').checked;
        disableControl = false;
        forwardAudio = true;
    } else if (isGameMode) {
        // Game Mode Presets
        videoCodec = 'h264';
        videoBuffer = '10';
        audioBuffer = ''; // Default
        audioBitRate = ''; // Default
        bitrate = '16M';
        maxFps = '90';
        maxSize = '1080';
        crop = '';

        // Game Mode Toggles
        stayAwake = false; // Default OFF for Game Mode
        fullscreen = document.getElementById('gameFullscreen').checked;
        keepWifiAwake = document.getElementById('gameKeepWifiAwake').checked;
        disableControl = true; // Default Disabled for Game Mode
        forwardAudio = false; // Default Disabled for Game Mode
    } else if (isCinemaMode) {
        // Cinema Mode Presets
        videoCodec = 'h265';
        videoBuffer = '300';
        audioBuffer = '300';
        audioBitRate = '320K';
        bitrate = '25M';
        maxFps = '60';
        maxSize = '2560';
        crop = '';

        // Cinema Mode Toggles
        stayAwake = false;
        fullscreen = document.getElementById('cinemaFullscreen').checked;
        keepWifiAwake = document.getElementById('cinemaKeepWifiAwake').checked;
        disableControl = true;
        forwardAudio = true;
    } else if (isAppMode) {
        // Single App Mode Presets
        const selectedApp = document.getElementById('appList').value;
        if (!selectedApp) {
            log('错误: 请先选择一个应用');
            return;
        }
        startApp = selectedApp;
        newDisplay = true;

        videoCodec = 'h265';
        videoBuffer = '50';
        audioBuffer = ''; 
        audioBitRate = ''; 
        bitrate = '18M';
        maxFps = '60';
        maxSize = '1080';
        crop = '';

        // App Mode Toggles
        stayAwake = true;
        fullscreen = document.getElementById('appFullscreen').checked;
        keepWifiAwake = document.getElementById('appKeepWifiAwake').checked;
        disableControl = false;
        forwardAudio = true;
    } else if (isAiMode) {
        // AI Inference Mode Presets
        videoCodec = 'h264';
        videoBuffer = '0';
        audioBuffer = '';
        audioBitRate = '';
        bitrate = '15M';
        maxFps = document.getElementById('aiMaxFps').value || '60';
        maxSize = '';
        {
            const cw = document.getElementById('aiCropWidth').value;
            const ch = document.getElementById('aiCropHeight').value;
            crop = cw && ch ? `${cw}:${ch}` : '';
        }

        // AI Mode Toggles
        stayAwake = false;
        fullscreen = false;
        keepWifiAwake = document.getElementById('aiKeepWifiAwake').checked;
        disableControl = true;
        forwardAudio = false;
    } else {
        // Custom Mode
        bitrate = document.getElementById('bitrate').value;
        maxFps = document.getElementById('maxFps').value;
        maxSize = document.getElementById('maxSize').value;
        videoCodec = document.getElementById('videoCodec').value;
        videoBuffer = document.getElementById('videoBuffer').value;
        audioBuffer = ''; // Custom UI doesn't have this input yet
        audioBitRate = ''; // Custom UI doesn't have this input yet
        const cw = document.getElementById('cropWidth').value;
        const ch = document.getElementById('cropHeight').value;
        crop = cw && ch ? `${cw}:${ch}` : '';

        // Custom Mode Toggles
        stayAwake = document.getElementById('customStayAwake').checked;
        fullscreen = document.getElementById('customFullscreen').checked;
        keepWifiAwake = document.getElementById('customKeepWifiAwake').checked;
        disableControl = !document.getElementById('customEnableControl').checked;
        forwardAudio = document.getElementById('customAudio').checked;
    }

    // Use currentSerial if available
    const serial = currentSerial;
    
    log(`正在启动 Scrcpy (${isMirrorMode ? '屏幕镜像模式' : (isGameMode ? '游戏模式' : (isCinemaMode ? '观影模式' : (isAppMode ? '单应用模式' : (isAiMode ? 'AI推理模式' : '自定义模式'))))})...`);
    const res = await api('start', 'POST', { 
        serial, bitrate, maxFps, maxSize, 
        videoCodec, videoBuffer, audioBuffer, audioBitRate,
        crop, stayAwake, fullscreen, keepWifiAwake, disableControl, forwardAudio,
        newDisplay, startApp, directStream, directStreamPort, shortcutMod
    });
    if (res.success) {
        log('Scrcpy 运行中...');
        startLatencyCheck();
    } else {
        log('错误: ' + res.message);
    }
}

async function stopScrcpy() {
    log('正在停止...');
    const res = await api('stop', 'POST');
    if (res.success) {
        log('已停止');
        stopLatencyCheck();
    } else {
        log('错误: ' + res.message);
    }
}

// Logic to avoid conflict between Stay Awake and No Control
document.getElementById('customEnableControl').addEventListener('change', function(e) {
    const stayAwake = document.getElementById('customStayAwake');
    if (!e.target.checked) {
        // If control is disabled, stay awake MUST be disabled
        stayAwake.checked = false;
        stayAwake.disabled = true;
        log('提示: 禁用控制时无法使用保持唤醒功能');
    } else {
        stayAwake.disabled = false;
    }
});

// Init
refreshDevices();
