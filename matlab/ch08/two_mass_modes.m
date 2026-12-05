% Natural frequencies, mode shapes, and frequency response of two carts
% joined by three equal springs.
% ME 3017, Unit 8. Uses the Control System Toolbox (tf, bode).
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

m = 1; k = 10; cd = 0.15;          % mass (kg), spring (N/m), damping to ground (N s/m)
M = diag([m m]);
K = [2*k, -k; -k, 2*k];
[V, L] = eig(K, M);                % K v = omega^2 M v
for i = 1:2
    fprintf("natural frequency %.3f rad/s, mode shape A/B = %+.2f\n", sqrt(L(i,i)), V(1,i)/V(2,i));
end

s = tf("s");
q = m*s^2 + cd*s + 2*k;
D = q^2 - k^2;
G1 = q/D;                          % X1(s)/U(s)
G2 = k/D;                          % X2(s)/U(s)
figure; bodemag(G1, G2, {1, 20}); grid on;
legend("$X_1/U$", "$X_2/U$", "Interpreter", "latex", "Location", "best");
