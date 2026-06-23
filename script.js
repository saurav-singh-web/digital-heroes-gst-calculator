document.addEventListener('DOMContentLoaded', () => {
    const netPriceInput = document.getElementById('net-price');
    const totalPriceInput = document.getElementById('total-price-input');
    const customGstInput = document.getElementById('custom-gst');
    const gstChips = document.querySelectorAll('.chip');
    
    const gstAmountDisplay = document.getElementById('gst-amount');
    const totalPriceDisplay = document.getElementById('total-price');
    
    const copyBtn = document.getElementById('copy-btn');
    const saveBtn = document.getElementById('save-btn');
    const clearLedgerBtn = document.getElementById('clear-ledger');
    const ledgerBody = document.getElementById('ledger-body');
    const emptyMsg = document.getElementById('empty-ledger-msg');
    
    let currentGstRate = 5; // Default 5%
    let lastEdited = 'net'; // 'net' or 'total'

    // Load ledger
    const loadLedger = () => {
        const ledger = JSON.parse(localStorage.getItem('gstLedger') || '[]');
        ledgerBody.innerHTML = '';
        if (ledger.length === 0) {
            emptyMsg.style.display = 'block';
            document.querySelector('.table-container').style.display = 'none';
        } else {
            emptyMsg.style.display = 'none';
            document.querySelector('.table-container').style.display = 'block';
            ledger.forEach(item => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>${item.date}</td>
                    <td>${formatCurrency(item.net)}</td>
                    <td>${item.rate}%</td>
                    <td>${formatCurrency(item.total)}</td>
                `;
                ledgerBody.appendChild(tr);
            });
        }
    };

    // Format currency
    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(amount);
    };

    const getGstRate = () => {
        let rate = currentGstRate;
        if (customGstInput.value !== '') {
            rate = parseFloat(customGstInput.value) || 0;
        }
        return rate;
    };

    // Calculate Forward (Net -> Total)
    const calculateForward = () => {
        let netPrice = parseFloat(netPriceInput.value);
        if (isNaN(netPrice)) {
            totalPriceInput.value = '';
            updateDisplays(0, 0);
            return;
        }
        if (netPrice < 0) {
            netPrice = Math.abs(netPrice);
            netPriceInput.value = netPrice;
        }
        const rate = getGstRate();
        const gstAmount = (netPrice * rate) / 100;
        const total = netPrice + gstAmount;

        totalPriceInput.value = parseFloat(total.toFixed(2));
        updateDisplays(gstAmount, total);
    };

    // Calculate Reverse (Total -> Net)
    const calculateReverse = () => {
        let total = parseFloat(totalPriceInput.value);
        if (isNaN(total)) {
            netPriceInput.value = '';
            updateDisplays(0, 0);
            return;
        }
        if (total < 0) {
            total = Math.abs(total);
            totalPriceInput.value = total;
        }
        const rate = getGstRate();
        // total = net * (1 + rate/100)
        const netPrice = total / (1 + rate / 100);
        const gstAmount = total - netPrice;

        netPriceInput.value = parseFloat(netPrice.toFixed(2));
        updateDisplays(gstAmount, total);
    };

    const updateDisplays = (gst, total) => {
        gstAmountDisplay.textContent = formatCurrency(gst);
        totalPriceDisplay.textContent = formatCurrency(total);
    };

    const recalculate = () => {
        if (lastEdited === 'net') {
            calculateForward();
        } else {
            calculateReverse();
        }
    };

    // Events
    netPriceInput.addEventListener('input', () => {
        lastEdited = 'net';
        recalculate();
    });

    totalPriceInput.addEventListener('input', () => {
        lastEdited = 'total';
        recalculate();
    });

    gstChips.forEach(chip => {
        chip.addEventListener('click', (e) => {
            const btn = e.currentTarget;
            gstChips.forEach(c => c.classList.remove('active'));
            btn.classList.add('active');
            
            currentGstRate = parseFloat(btn.dataset.rate);
            customGstInput.value = '';
            recalculate();
        });
    });

    customGstInput.addEventListener('input', () => {
        if (customGstInput.value !== '') {
            let val = parseFloat(customGstInput.value);
            if (val < 0) {
                val = Math.abs(val);
                customGstInput.value = val;
            }
            let matched = false;
            gstChips.forEach(c => {
                if (parseFloat(c.dataset.rate) === val) {
                    c.classList.add('active');
                    matched = true;
                } else {
                    c.classList.remove('active');
                }
            });
            if (!matched) {
                gstChips.forEach(c => c.classList.remove('active'));
            }
        } else {
            gstChips.forEach(c => {
                if(parseFloat(c.dataset.rate) === 5) {
                    c.classList.add('active');
                    currentGstRate = 5;
                } else {
                    c.classList.remove('active');
                }
            });
        }
        recalculate();
    });

    // Copy Breakdown
    copyBtn.addEventListener('click', () => {
        const net = parseFloat(netPriceInput.value) || 0;
        const rate = getGstRate();
        const total = parseFloat(totalPriceInput.value) || 0;
        const gstAmount = total - net;

        const text = `Net: ${formatCurrency(net)} | GST (${rate}%): ${formatCurrency(gstAmount)} | Total: ${formatCurrency(total)}`;
        
        navigator.clipboard.writeText(text).then(() => {
            const originalHTML = copyBtn.innerHTML;
            copyBtn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><polyline points="20 6 9 17 4 12"></polyline></svg> Copied!';
            copyBtn.classList.add('success');
            setTimeout(() => {
                copyBtn.innerHTML = originalHTML;
                copyBtn.classList.remove('success');
            }, 2000);
        }).catch(err => {
            console.error('Failed to copy: ', err);
        });
    });

    // Save to Ledger
    saveBtn.addEventListener('click', () => {
        const net = parseFloat(netPriceInput.value);
        const total = parseFloat(totalPriceInput.value);
        if (isNaN(net) || isNaN(total)) return;

        const rate = getGstRate();
        const ledger = JSON.parse(localStorage.getItem('gstLedger') || '[]');
        
        const now = new Date();
        const dateStr = now.toLocaleDateString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

        ledger.unshift({ date: dateStr, net, rate, total });
        // Keep only last 10
        if (ledger.length > 10) ledger.pop();

        localStorage.setItem('gstLedger', JSON.stringify(ledger));
        loadLedger();

        const originalHTML = saveBtn.innerHTML;
        saveBtn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><polyline points="20 6 9 17 4 12"></polyline></svg> Saved!';
        saveBtn.classList.add('success');
        setTimeout(() => {
            saveBtn.innerHTML = originalHTML;
            saveBtn.classList.remove('success');
        }, 2000);
    });

    clearLedgerBtn.addEventListener('click', () => {
        localStorage.removeItem('gstLedger');
        loadLedger();
    });

    // Initial setup
    loadLedger();
    calculateForward();
});
