document.addEventListener("DOMContentLoaded", function () {
        const cake = document.querySelector(".cake");
        const candleCountDisplay = document.getElementById("candleCount");
        const cakeTextInput = document.getElementById("cakeText");
        const cakeDisplayText = document.getElementById("cakeDisplayText");
        let candles = [];
        let audioContext;
        let analyser;
        let microphone;

        // Load candles and text from URL on page load
        loadDataFromURL();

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

        function encodeText(text) {
          // Simple base64 encoding for URL safety
          return btoa(encodeURIComponent(text)).replace(/[+/=]/g, (match) => {
            return { '+': '-', '/': '_', '=': '' }[match];
          });
        }

        function decodeText(encodedText) {
          try {
            // Restore base64 padding and characters
            let base64 = encodedText.replace(/[-_]/g, (match) => {
              return { '-': '+', '_': '/' }[match];
            });
            while (base64.length % 4) {
              base64 += '=';
            }
            return decodeURIComponent(atob(base64));
          } catch (error) {
            return '';
          }
        }

        function saveCandlesToURL() {
          const candleData = candles.map(candle => {
            const left = Math.round(parseInt(candle.style.left));
            const top = Math.round(parseInt(candle.style.top));
            const out = candle.classList.contains("out") ? 1 : 0;
            return (left << 11) | (top << 1) | out;
          });
          
          const compactData = candleData.map(num => num.toString(36)).join('.');
          const text = cakeTextInput.value.trim();
          
          const url = new URL(window.location);
          
          if (candles.length === 0) {
            url.searchParams.delete('d');
          } else {
            url.searchParams.set('d', compactData);
          }
          
          if (text) {
            url.searchParams.set('t', encodeText(text));
          } else {
            url.searchParams.delete('t');
          }
          
          window.history.replaceState({}, '', url);
        }

        function loadDataFromURL() {
          const params = new URLSearchParams(window.location.search);
          // Load candles
          const compactData = params.get('d');
          if (compactData) {
            try {
              const numbers = compactData.split('.').map(str => parseInt(str, 36));
              
              numbers.forEach(num => {
                if (!isNaN(num) && num > 0) {
                  const out = num & 1;
                  const top = (num >> 1) & 0x3FF;
                  const left = (num >> 11) & 0x3FF;
                  addCandle(left, top, out === 1);
                }
              });
            } catch (error) {
              console.log('Error loading candles from URL:', error);
            }
          }

          // Load text
         const encodedText = params.get('t');
          if (encodedText) {
            const decodedText = decodeText(encodedText);
            if (decodedText) {
              cakeTextInput.value = decodedText;
              displayTextWithAnimation(decodedText);
              
              // Hide the text input section when viewing a shared link
              const textInputSection = document.querySelector('.text-input-section');
              textInputSection.style.display = 'none';
            }
          }

          // Fallback to old format
          const oldCompactData = params.get('c');
          if (oldCompactData && !compactData) {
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

        function displayTextWithAnimation(text) {
          if (text.trim()) {
            cakeDisplayText.textContent = text;
            cakeDisplayText.classList.remove('show');
            // Force reflow
            cakeDisplayText.offsetHeight;
            cakeDisplayText.classList.add('show');
          }
        }

        function updateURL() {
          saveCandlesToURL();
        }

        // Update URL when text changes
        cakeTextInput.addEventListener('input', function() {
          updateURL();
        });

        // Global functions for button clicks
        window.copyShareLink = function() {
          const candleData = candles.map(candle => {
            const left = Math.round(parseInt(candle.style.left));
            const top = Math.round(parseInt(candle.style.top));
            const out = candle.classList.contains("out") ? 1 : 0;
            return (left << 11) | (top << 1) | out;
          });
          
          const compactData = candleData.map(num => num.toString(36)).join('.');
          const text = cakeTextInput.value.trim();
          
          let shortUrl = `${window.location.origin}${window.location.pathname}`;
          const params = new URLSearchParams();
          
          if (candles.length > 0) {
            params.set('d', compactData);
          }
          
          if (text) {
            params.set('t', encodeText(text));
          }
          
          if (params.toString()) {
            shortUrl += '?' + params.toString();
          }
          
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
          cakeTextInput.value = '';
          cakeDisplayText.textContent = '';
          cakeDisplayText.classList.remove('show');
          updateCandleCount();
          
          // Clear URL parameters
          const url = new URL(window.location);
          url.searchParams.delete('c');
          url.searchParams.delete('d');
          url.searchParams.delete('t');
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
            updateURL();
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
