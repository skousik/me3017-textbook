% Resonance of a second-order system for several damping ratios.
% ME 3017, Unit 8. Uses the Control System Toolbox (tf, bode).
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

wn = 1;                          % natural frequency (rad/s)
zetas = [0.05 0.1 0.2 0.4 0.7 1];
w = logspace(-1.3, 1.7, 500);
figure;
for z = zetas
    G = tf(wn^2, [1, 2*z*wn, wn^2]);
    [mag, ph] = bode(G, w);
    subplot(2, 1, 1); semilogx(w, 20*log10(squeeze(mag)), "DisplayName", sprintf("\\zeta = %.2f", z)); hold on;
    subplot(2, 1, 2); semilogx(w, squeeze(ph)); hold on;
    if z < 1/sqrt(2)
        wr = wn*sqrt(1 - 2*z^2);
        Mr = 1/(2*z*sqrt(1 - z^2));
        fprintf("zeta = %.2f: resonant frequency %.3f rad/s, peak %.2f (%.1f dB)\n", z, wr, Mr, 20*log10(Mr));
    end
end
subplot(2, 1, 1); ylabel("gain (dB)"); ylim([-60 30]); legend("Location", "southwest");
subplot(2, 1, 2); ylabel("phase (deg)"); xlabel("frequency $\omega$ (rad/s)");
