import os
import json
import requests
import yfinance as yf
from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__, static_folder='static')
CORS(app)

PURDUE_API_KEY = os.getenv('PURDUE_API_KEY')
PURDUE_API_URL = 'https://api.openai.com/v1/chat/completions'
PURDUE_MODEL   = 'gpt-4o-mini'

# ─── Serve Frontend ───────────────────────────────────────────────────────────

@app.route('/')
def index():
    return send_from_directory('static', 'index.html')

@app.route('/static/<path:path>')
def serve_static(path):
    return send_from_directory('static', path)

# ─── GenAI Chat Proxy ─────────────────────────────────────────────────────────

@app.route('/api/chat', methods=['POST'])
def chat():
    body = request.get_json()
    messages  = body.get('messages', [])
    system    = body.get('system', 'You are a helpful finance tutor for college students. Explain concepts clearly without heavy jargon. Use real-world analogies.')
    
    payload = {
        'model': PURDUE_MODEL,
        'messages': [{'role': 'system', 'content': system}] + messages,
        'temperature': 0.7,
        'max_tokens': 800
    }
    headers = {
        'Authorization': f'Bearer {PURDUE_API_KEY}',
        'Content-Type': 'application/json'
    }
    try:
        resp = requests.post(PURDUE_API_URL, json=payload, headers=headers, timeout=30)
        resp.raise_for_status()
        data = resp.json()
        return jsonify({'reply': data['choices'][0]['message']['content']})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# ─── Yahoo Finance — Historical Prices ────────────────────────────────────────

@app.route('/api/yahoo')
def yahoo():
    ticker = request.args.get('ticker', 'SPY')
    period = request.args.get('period', '5y')
    interval = request.args.get('interval', '1mo')
    try:
        tk = yf.Ticker(ticker)
        hist = tk.history(period=period, interval=interval)
        hist.index = hist.index.strftime('%Y-%m-%d')
        data = {
            'ticker': ticker,
            'dates': list(hist.index),
            'closes': [round(float(v), 2) for v in hist['Close'].tolist()]
        }
        return jsonify(data)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# ─── Yahoo Finance — Multi-Stock Fundamentals ─────────────────────────────────

@app.route('/api/stocks')
def stocks():
    tickers_raw = request.args.get('tickers', 'AAPL,MSFT,GOOGL,AMZN,JPM,JNJ,XOM,BRK-B,UNH,V')
    tickers = [t.strip() for t in tickers_raw.split(',')]
    results = []
    for sym in tickers:
        try:
            tk = yf.Ticker(sym)
            info = tk.info
            results.append({
                'ticker': sym,
                'name': info.get('shortName', sym),
                'sector': info.get('sector', 'Unknown'),
                'pe': info.get('trailingPE'),
                'pb': info.get('priceToBook'),
                'roe': info.get('returnOnEquity'),
                'beta': info.get('beta'),
                'marketCap': info.get('marketCap'),
                'price': info.get('currentPrice') or info.get('regularMarketPrice'),
                'momentum_1y': None  # filled below
            })
        except Exception:
            results.append({'ticker': sym, 'error': True})
    # Compute 1-year momentum for each
    for item in results:
        if item.get('error'):
            continue
        try:
            tk = yf.Ticker(item['ticker'])
            hist = tk.history(period='1y', interval='1mo')
            closes = hist['Close'].tolist()
            if len(closes) >= 2:
                item['momentum_1y'] = round((closes[-1] / closes[0] - 1) * 100, 2)
        except Exception:
            pass
    return jsonify(results)

# ─── Yahoo Finance — Portfolio Backtest ───────────────────────────────────────

@app.route('/api/backtest')
def backtest():
    """
    Given an allocation dict and a time period, simulate portfolio returns.
    Query params: alloc=SPY:60,AGG:30,GLD:10  period=5y
    """
    alloc_raw = request.args.get('alloc', 'SPY:60,AGG:30,GLD:10')
    period    = request.args.get('period', '5y')
    pairs     = [p.split(':') for p in alloc_raw.split(',')]
    tickers   = [p[0] for p in pairs]
    weights   = [float(p[1]) / 100.0 for p in pairs]

    try:
        data = {}
        for sym in tickers:
            tk = yf.Ticker(sym)
            hist = tk.history(period=period, interval='1mo')
            hist.index = hist.index.strftime('%Y-%m-%d')
            data[sym] = hist['Close']

        import pandas as pd
        df = pd.DataFrame(data).dropna()
        normalized = df / df.iloc[0]
        portfolio = sum(normalized[tickers[i]] * weights[i] for i in range(len(tickers)))
        
        return jsonify({
            'dates': list(df.index),
            'portfolio': [round(v, 4) for v in portfolio.tolist()],
            'components': {sym: [round(v, 4) for v in normalized[sym].tolist()] for sym in tickers}
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    print("🚀 Learning Tool server starting at http://localhost:5000")
    app.run(debug=True, port=5000)
