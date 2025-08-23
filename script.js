document.addEventListener("DOMContentLoaded", function () {
  const cake = document.querySelector(".cake");
  const candleCountDisplay = document.getElementById("candleCount");
  let candles = [];
  let audioContext;
  let analyser;
  let microphone;

  // Load candles from URL on page load
  loadCandlesFromURL();

  function updateCandleCount() {
    const activeCandles = candles.filter(
      (candle) => !candle.classList.contains("out")
    ).length;
    candleCountDisplay.textContent = activeCandles;
  }

  function addCandle(left, top, isOut = false) {
    const candle = document.createElement("div");
    candle.className = "candle";
    if (isOut) candle.classList.add("out");
    candle.style.left = left + "px";
    candle.style.top = top + "px";

    const flame = document.createElement("div");
    flame.className = "flame";
    candle.appendChild(flame);

    cake.appendChild(candle);
    candles.push(candle);
    updateCandleCount();
    updateURL();
  }

  function saveCandlesToURL() {
    // Compress candle data more efficiently
    const candleData = candles.map(candle => {
      const left = Math.round(parseInt(candle.style.left));
      const top = Math.round(parseInt(candle.style.top));
      const out = candle.classList.contains("out") ? 1 : 0;
      // Pack into a single number: left(10 bits) + top(10 bits) + out(1 bit) = 21 bits max
      return (left << 11) | (top << 1) | out;
    });
    
    // Convert to base36 for shorter representation
    const compactData = candleData.map(num => num.toString(36)).join(',');
    
    const url = new URL(window.location);
    if (candles.length === 0) {
      url.searchParams.delete('c');
    } else {
      url.searchParams.set('c', compactData);
    }
    window.history.replaceState({}, '', url);
  }

  function loadCandlesFromURL() {
    const params = new URLSearchParams(window.location.search);
    
    // Check for new compact format (d parameter)
    const compactData = params.get('d');
    if (compactData) {
      try {
        // Split the string into chunks of varying lengths (base36 numbers)
        const numbers = [];
        let i = 0;
        while (i < compactData.length) {
          // Try different lengths to find valid base36 numbers
          let found = false;
          for (let len = 1; len <= 6; len++) {
            if (i + len <= compactData.length) {
              const chunk = compactData.substring(i, i + len);
              const num = parseInt(chunk, 36);
              if (!isNaN(num) && num > 0) {
                // Validate that this could be a valid candle position
                const left = (num >> 11) & 0x3FF;
                const top = (num >> 1) & 0x3FF;
                if (left < 1024 && top < 1024) {
                  numbers.push(num);
                  i += len;
                  found = true;
                  break;
                }
              }
            }
          }
          if (!found) {
            i++; // Skip invalid character
          }
        }
        
        numbers.forEach(num => {
          const out = num & 1;
          const top = (num >> 1) & 0x3FF;
          const left = (num >> 11) & 0x3FF;
          addCandle(left, top, out === 1);
        });
        return;
      } catch (error) {
        console.log('Error loading compact candles from URL:', error);
      }
    }
    
    // Fallback to old comma-separated format
    const oldCompactData = params.get('c');
    if (oldCompactData) {
      try {
        const compactNumbers = oldCompactData.split(',').map(str => parseInt(str, 36));
        compactNumbers.forEach(num => {
          const out = num & 1;
          const top = (num >> 1) & 0x3FF;
          const left = (num >> 11) & 0x3FF;
          addCandle(left, top, out === 1);
        });
      } catch (error) {
        console.log('Error loading candles from URL:', error);
      }
    }
  }

  function updateURL() {
    saveCandlesToURL();
  }

  // Global functions for button clicks
  window.copyShareLink = function() {
    const candleData = candles.map(candle => {
      const left = Math.round(parseInt(candle.style.left));
      const top = Math.round(parseInt(candle.style.top));
      const out = candle.classList.contains("out") ? 1 : 0;
      // Pack into a single number: left(10 bits) + top(10 bits) + out(1 bit)
      return (left << 11) | (top << 1) | out;
    });
    
    // Convert to base36 and compress further
    const compactData = candleData.map(num => num.toString(36)).join('');
    
    // Create short URL
    const shortUrl = `${window.location.origin}${window.location.pathname}?d=${compactData}`;
    
    const button = document.querySelector('.share-link');
    const originalText = button.textContent;
    
    navigator.clipboard.writeText(shortUrl).then(() => {
      button.textContent = '✅ Copied!';
      setTimeout(() => {
        button.textContent = originalText;
      }, 2000);
    }).catch(() => {
      // Fallback for browsers that don't support clipboard API
      const textArea = document.createElement('textarea');
      textArea.value = shortUrl;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      button.textContent = '✅ Copied!';
      setTimeout(() => {
        button.textContent = originalText;
      }, 2000);
    });
  };

  window.clearCandles = function() {
    candles.forEach(candle => candle.remove());
    candles = [];
    updateCandleCount();
    
    // Clear URL parameters
    const url = new URL(window.location);
    url.searchParams.delete('c');
    window.history.replaceState({}, '', url);
  };

  cake.addEventListener("click", function (event) {
    const rect = cake.getBoundingClientRect();
    const left = event.clientX - rect.left;
    const top = event.clientY - rect.top;
    addCandle(left, top);
  });

  function isBlowing() {
    if (!analyser) return false;
    
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    analyser.getByteFrequencyData(dataArray);

    let sum = 0;
    for (let i = 0; i < bufferLength; i++) {
      sum += dataArray[i];
    }
    let average = sum / bufferLength;

    return average > 40;
  }

  function blowOutCandles() {
    let blownOut = 0;

    if (isBlowing()) {
      candles.forEach((candle) => {
        if (!candle.classList.contains("out") && Math.random() > 0.5) {
          candle.classList.add("out");
          blownOut++;
        }
      });
    }

    if (blownOut > 0) {
      updateCandleCount();
      updateURL(); // Save state when candles are blown out
    }
  }

  // Initialize microphone
  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then(function (stream) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        analyser = audioContext.createAnalyser();
        microphone = audioContext.createMediaStreamSource(stream);
        microphone.connect(analyser);
        analyser.fftSize = 256;
        setInterval(blowOutCandles, 200);
      })
      .catch(function (err) {
        console.log("Unable to access microphone: " + err);
      });
  } else {
    console.log("getUserMedia not supported on your browser!");
  }
});